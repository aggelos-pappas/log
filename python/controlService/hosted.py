import hashlib
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy.engine import Engine
from sqlmodel import Session, select

from controlService.hostedFly import FlyMachines, app_name, new_secret
from controlService.models import (
    SubscriptionStatus,
    TeamSubscription,
    TeamWorkspaceSelection,
    Workspace,
    WorkspacePairing,
    WorkspaceProvider,
    WorkspaceStatus,
)
from controlService.security import new_token, token_hash
from controlService.settings import PAIRING_SECONDS, Settings

HOSTED_PAIRING_SECONDS = max(PAIRING_SECONDS, 900)


def subscription_of(db: Session, teamId: UUID) -> TeamSubscription | None:
    return db.get(TeamSubscription, teamId)


def hosted_workspaces(db: Session, teamId: UUID) -> list[Workspace]:
    return list(db.exec(select(Workspace).where(Workspace.teamId == teamId, Workspace.provider == WorkspaceProvider.hosted, Workspace.status != WorkspaceStatus.revoked)).all())


def open_hosted(db: Session, settings: Settings, teamId: UUID, userId: UUID) -> tuple[Workspace, dict[str, str]]:
    now = datetime.now(timezone.utc)
    workspace = Workspace(teamId=teamId, createdBy=userId, provider=WorkspaceProvider.hosted)
    db.add(workspace)
    db.flush()
    selection = db.get(TeamWorkspaceSelection, teamId)
    if selection:
        selection.workspaceId = workspace.id
        selection.selectedBy = userId
        selection.selectedAt = now
        selection.generation += 1
        db.add(selection)
    else:
        db.add(TeamWorkspaceSelection(teamId=teamId, workspaceId=workspace.id, selectedBy=userId))
    proof = new_secret()
    token = new_token()
    installationId = str(uuid4())
    db.add(WorkspacePairing(teamId=teamId, workspaceId=workspace.id, approvedBy=userId, tokenHash=token_hash(token), challengeHash=hashlib.sha256(proof.encode()).hexdigest(), expiresAt=now + timedelta(seconds=HOSTED_PAIRING_SECONDS)))
    workspace.providerRuntimeId = app_name(str(workspace.id))
    db.add(workspace)
    db.commit()
    db.refresh(workspace)
    runtimeSecrets = {
        "LOG_RUNTIME_ORIGIN": settings.appOrigin,
        "LOG_PAIRING_TOKEN": token,
        "LOG_PAIRING_PROOF": proof,
        "LOG_INSTALLATION_ID": installationId,
    }
    return workspace, runtimeSecrets


def provision_hosted(engine: Engine, settings: Settings, workspaceId: UUID, runtimeSecrets: dict[str, str], fly: FlyMachines | None = None) -> None:
    fly = fly or FlyMachines(settings.flyApiToken or "", settings.flyOrg)
    try:
        machine = fly.provision(str(workspaceId), settings.hostedImage or "", settings.hostedRegion, runtimeSecrets)
        summary = {"hosted": {"app": machine.app, "region": machine.region, "machineId": machine.machineId}}
        failed = None
    except Exception as error:
        summary = {"hosted": {"error": str(error)[:300]}}
        failed = WorkspaceStatus.incompatible
    with Session(engine) as db:
        workspace = db.get(Workspace, workspaceId)
        if not workspace:
            return
        workspace.capabilitySummary = {**(workspace.capabilitySummary or {}), **summary}
        if failed:
            workspace.status = failed
        workspace.updatedAt = datetime.now(timezone.utc)
        db.add(workspace)
        db.commit()


def settle_hosted(engine: Engine, settings: Settings, teamId: UUID, fly: FlyMachines | None = None) -> int:
    fly = fly or FlyMachines(settings.flyApiToken or "", settings.flyOrg)
    with Session(engine) as db:
        running = subscription_allows_hosted(subscription_of(db, teamId))
        apps = [workspace.providerRuntimeId for workspace in hosted_workspaces(db, teamId) if workspace.providerRuntimeId]
    for app in apps:
        if running:
            fly.start(app)
        else:
            fly.stop(app)
    return len(apps)


def remove_hosted(settings: Settings, app: str, fly: FlyMachines | None = None) -> None:
    fly = fly or FlyMachines(settings.flyApiToken or "", settings.flyOrg)
    fly.delete_app(app)


def subscription_allows_hosted(subscription: TeamSubscription | None) -> bool:
    return bool(subscription and subscription.status == SubscriptionStatus.active)
