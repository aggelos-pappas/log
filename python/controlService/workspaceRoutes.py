import hashlib
import re
import secrets
import time
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from controlService.access import current_caller, parse_id, team_access
from controlService.bridge import Bridges
from controlService.dispatchAuthority import public_key
from controlService.errors import ApiError
from controlService.hosted import drop_unstarted, hosted_workspaces, never_started, open_hosted, provision_hosted, remove_hosted, subscription_allows_hosted, subscription_of
from controlService.models import (
    RuntimeCredential,
    RuntimeLink,
    TeamWorkspaceSelection,
    Workspace,
    WorkspacePairing,
    WorkspaceProvider,
    WorkspaceStatus,
)
from controlService.security import aware, new_token, same, token_hash
from controlService.settings import PAIRING_SECONDS, PROTOCOL_VERSION, RUNTIME_CREDENTIAL_DAYS, Settings
from controlService.views import PairingCreate, PairingView, RuntimeCredentialView, RuntimeLinkCreate, RuntimeLinkPoll, RuntimeLinkStarted, RuntimeLinkState, RuntimeLinkView, RuntimePair, WorkspaceCreate, WorkspaceSelect, WorkspaceView

NO_STORE = {"Cache-Control": "no-store"}
HEX64 = re.compile(r"^[0-9a-f]{64}$")
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
LINK_SECONDS = 600
LINK_POLL_SECONDS = 3
APPROVE_TRIES_PER_HOUR = 10
DEVICE_NAME = re.compile(r"[^A-Za-z0-9 ._'()-]")


def new_user_code() -> str:
    raw = "".join(CODE_ALPHABET[byte % len(CODE_ALPHABET)] for byte in secrets.token_bytes(8))
    return f"{raw[:4]}-{raw[4:]}"


def normal_code(code: str) -> str:
    raw = re.sub(r"[^A-Z0-9]", "", code.upper())
    return f"{raw[:4]}-{raw[4:]}" if len(raw) == 8 else ""


def issue_pairing(db: Session, teamId, workspace: Workspace, userId, challengeHash: str) -> tuple[WorkspacePairing, str]:
    now = datetime.now(timezone.utc)
    db.execute(update(WorkspacePairing).where(WorkspacePairing.workspaceId == workspace.id, WorkspacePairing.consumedAt.is_(None), WorkspacePairing.revokedAt.is_(None)).values(revokedAt=now, updatedAt=now))
    token = new_token()
    pairing = WorkspacePairing(teamId=teamId, workspaceId=workspace.id, approvedBy=userId, tokenHash=token_hash(token), challengeHash=challengeHash, expiresAt=now + timedelta(seconds=PAIRING_SECONDS))
    db.add(pairing)
    return pairing, token


def live_status(workspace: Workspace, bridges: Bridges) -> WorkspaceStatus:
    if never_started(workspace):
        return WorkspaceStatus.incompatible
    if workspace.status in (WorkspaceStatus.revoked, WorkspaceStatus.incompatible, WorkspaceStatus.pending):
        return workspace.status
    return WorkspaceStatus.ready if bridges.get(workspace.id) else WorkspaceStatus.offline


def workspace_view(workspace: Workspace, selectedId, bridges: Bridges) -> WorkspaceView:
    return WorkspaceView(
        id=str(workspace.id),
        provider=workspace.provider,
        status=live_status(workspace, bridges),
        selected=selectedId == workspace.id,
        lastContactAt=aware(workspace.lastContactAt),
        capabilities=workspace.capabilitySummary or None,
        browserConnection=None,
    )


def selection_of(db: Session, teamId) -> TeamWorkspaceSelection | None:
    return db.get(TeamWorkspaceSelection, teamId)


def team_workspace(db: Session, teamId, workspaceId: str) -> Workspace:
    workspace = db.exec(select(Workspace).where(Workspace.id == parse_id(workspaceId), Workspace.teamId == teamId)).first()
    if not workspace:
        raise ApiError("notFound")
    return workspace


def workspace_router(settings: Settings, open_db, bridges: Bridges, engine=None, provision=provision_hosted, remove=remove_hosted) -> APIRouter:
    router = APIRouter()

    @router.get("/teams/{teamId}/workspaces", response_model=list[WorkspaceView])
    def list_workspaces(teamId: str, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=False), teamId)
        selection = selection_of(db, access.team.id)
        rows = db.exec(select(Workspace).where(Workspace.teamId == access.team.id).order_by(Workspace.createdAt)).all()
        return [workspace_view(row, selection.workspaceId if selection else None, bridges) for row in rows]

    @router.post("/teams/{teamId}/workspaces", response_model=WorkspaceView, status_code=201)
    def create_workspace(teamId: str, body: WorkspaceCreate, request: Request, response: Response, background: BackgroundTasks, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "workspaceAdmin")
        if body.provider == WorkspaceProvider.boat:
            raise ApiError("providerUnavailable", "boat workspaces are not connected yet")
        if body.provider == WorkspaceProvider.hosted:
            if not settings.hostedReady or engine is None:
                raise ApiError("providerUnavailable", "hosted workspaces are not set up on this service")
            if not subscription_allows_hosted(subscription_of(db, access.team.id)):
                raise ApiError("forbidden", "pick a plan in Subscription before starting a hosted workspace")
            failed = drop_unstarted(db, access.team.id)
            if hosted_workspaces(db, access.team.id):
                raise ApiError("conflict", "this team already has a hosted workspace")
            teamKey, userKey = access.team.id, access.caller.user.id
            try:
                workspace, runtimeSecrets = open_hosted(db, settings, teamKey, userKey)
            except IntegrityError as error:
                db.rollback()
                raise ApiError("conflict", "this team already has a hosted workspace") from error
            for app in failed:
                background.add_task(remove, settings, app)
            background.add_task(provision, engine, settings, workspace.id, runtimeSecrets)
            selection = selection_of(db, access.team.id)
            return workspace_view(workspace, selection.workspaceId if selection else None, bridges)
        workspace = Workspace(teamId=access.team.id, createdBy=access.caller.user.id, provider=body.provider)
        db.add(workspace)
        db.flush()
        selection = selection_of(db, access.team.id)
        if not selection:
            db.add(TeamWorkspaceSelection(teamId=access.team.id, workspaceId=workspace.id, selectedBy=access.caller.user.id))
        db.commit()
        db.refresh(workspace)
        selection = selection_of(db, access.team.id)
        return workspace_view(workspace, selection.workspaceId if selection else None, bridges)

    @router.post("/teams/{teamId}/workspaceSelection", response_model=WorkspaceView)
    def select_workspace(teamId: str, body: WorkspaceSelect, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "workspaceAdmin")
        workspace = team_workspace(db, access.team.id, body.workspaceId)
        if workspace.status == WorkspaceStatus.revoked:
            raise ApiError("runtimeRevoked")
        now = datetime.now(timezone.utc)
        selection = db.exec(select(TeamWorkspaceSelection).where(TeamWorkspaceSelection.teamId == access.team.id).with_for_update()).first()
        current = selection.generation if selection else 0
        if body.expectedGeneration != current:
            db.rollback()
            raise ApiError("conflict", f"the selection changed, generation is {current}")
        if selection:
            selection.workspaceId = workspace.id
            selection.selectedBy = access.caller.user.id
            selection.selectedAt = now
            selection.generation = current + 1
        else:
            selection = TeamWorkspaceSelection(teamId=access.team.id, workspaceId=workspace.id, selectedBy=access.caller.user.id, generation=1)
        db.add(selection)
        db.commit()
        return workspace_view(workspace, workspace.id, bridges)

    @router.post("/teams/{teamId}/workspaces/{workspaceId}/pairings", response_model=PairingView, status_code=201)
    def create_pairing(teamId: str, workspaceId: str, body: PairingCreate, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "workspaceAdmin")
        workspace = team_workspace(db, access.team.id, workspaceId)
        if workspace.status == WorkspaceStatus.revoked:
            raise ApiError("runtimeRevoked")
        if not HEX64.match(body.challengeHash):
            raise ApiError("invalidInput", "challengeHash is sha256 hex of the runtime's challenge proof")
        pairing, token = issue_pairing(db, access.team.id, workspace, access.caller.user.id, body.challengeHash)
        db.commit()
        return PairingView(id=str(pairing.id), token=token, expiresAt=pairing.expiresAt, workspaceId=str(workspace.id))

    @router.post("/teams/{teamId}/workspaces/{workspaceId}/revoke", status_code=204)
    async def revoke_workspace(teamId: str, workspaceId: str, request: Request, background: BackgroundTasks, db: Session = Depends(open_db)):
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "workspaceAdmin")
        workspace = team_workspace(db, access.team.id, workspaceId)
        now = datetime.now(timezone.utc)
        workspace.status = WorkspaceStatus.revoked
        workspace.revokedAt = now
        workspace.updatedAt = now
        workspace.connectionGeneration += 1
        db.add(workspace)
        db.execute(update(RuntimeCredential).where(RuntimeCredential.workspaceId == workspace.id, RuntimeCredential.revokedAt.is_(None)).values(revokedAt=now, updatedAt=now))
        db.execute(update(WorkspacePairing).where(WorkspacePairing.workspaceId == workspace.id, WorkspacePairing.consumedAt.is_(None), WorkspacePairing.revokedAt.is_(None)).values(revokedAt=now, updatedAt=now))
        db.commit()
        await bridges.close(workspace.id, 4403, "workspace revoked")
        if workspace.provider == WorkspaceProvider.hosted and workspace.providerRuntimeId:
            background.add_task(remove, settings, workspace.providerRuntimeId)
        return Response(status_code=204, headers=NO_STORE)

    @router.post("/runtime/pair", response_model=RuntimeCredentialView)
    def pair_runtime(body: RuntimePair, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        now = datetime.now(timezone.utc)
        pairing = db.exec(select(WorkspacePairing).where(WorkspacePairing.tokenHash == token_hash(body.pairingToken))).first()
        if not pairing or pairing.consumedAt or pairing.revokedAt or aware(pairing.expiresAt) <= now:
            raise ApiError("unauthenticated", "the pairing code is used, withdrawn or expired")
        if not same(hashlib.sha256(body.challengeProof.encode()).hexdigest(), pairing.challengeHash):
            raise ApiError("unauthenticated", "the pairing code does not match this runtime")
        consumed = db.execute(update(WorkspacePairing).where(WorkspacePairing.id == pairing.id, WorkspacePairing.consumedAt.is_(None), WorkspacePairing.revokedAt.is_(None)).values(consumedAt=now, updatedAt=now))
        if consumed.rowcount != 1:
            db.rollback()
            raise ApiError("unauthenticated", "the pairing code is used, withdrawn or expired")
        workspace = db.exec(select(Workspace).where(Workspace.id == pairing.workspaceId, Workspace.teamId == pairing.teamId).with_for_update()).one()
        if workspace.status == WorkspaceStatus.revoked:
            db.rollback()
            raise ApiError("runtimeRevoked")
        db.execute(update(RuntimeCredential).where(RuntimeCredential.workspaceId == workspace.id, RuntimeCredential.revokedAt.is_(None)).values(revokedAt=now, updatedAt=now))
        previous = db.exec(select(RuntimeCredential.generation).where(RuntimeCredential.workspaceId == workspace.id).order_by(RuntimeCredential.generation.desc())).first() or 0
        secret = new_token()
        credential = RuntimeCredential(workspaceId=workspace.id, tokenHash=token_hash(secret), generation=previous + 1, expiresAt=now + timedelta(days=RUNTIME_CREDENTIAL_DAYS))
        workspace.installationId = parse_id(body.installationId)
        workspace.status = WorkspaceStatus.connecting
        workspace.connectionGeneration += 1
        workspace.updatedAt = now
        db.add(credential)
        db.add(workspace)
        db.commit()
        return RuntimeCredentialView(workspaceId=str(workspace.id), credential=secret, generation=credential.generation, expiresAt=credential.expiresAt)

    approve_tries: dict[str, list[float]] = {}

    def link_status(link: RuntimeLink, now: datetime) -> str:
        if link.collectedAt:
            return "collected"
        if link.approvedAt:
            return "approved"
        return "expired" if aware(link.expiresAt) <= now else "pending"

    def pending_link(db: Session, code: str) -> RuntimeLink:
        now = datetime.now(timezone.utc)
        link = db.exec(select(RuntimeLink).where(RuntimeLink.userCode == normal_code(code)).order_by(RuntimeLink.createdAt.desc())).first() if normal_code(code) else None
        if not link or aware(link.expiresAt) <= now:
            raise ApiError("notFound", "that link code is wrong or expired; run log runtime link again")
        return link

    @router.post("/runtime/links", response_model=RuntimeLinkStarted, status_code=201)
    def start_link(body: RuntimeLinkCreate, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        if not HEX64.match(body.challengeHash):
            raise ApiError("invalidInput", "challengeHash is sha256 hex of the runtime's challenge proof")
        now = datetime.now(timezone.utc)
        poll = new_token()
        code = new_user_code()
        while db.exec(select(RuntimeLink.id).where(RuntimeLink.userCode == code, RuntimeLink.expiresAt > now)).first():
            code = new_user_code()
        name = DEVICE_NAME.sub("", body.deviceName).strip()[:60] or "This computer"
        link = RuntimeLink(userCode=code, pollHash=token_hash(poll), challengeHash=body.challengeHash, deviceName=name, expiresAt=now + timedelta(seconds=LINK_SECONDS))
        db.add(link)
        db.commit()
        return RuntimeLinkStarted(pollToken=poll, userCode=code, verifyUrl=f"{settings.consoleOrigin}/console/link?code={code}", expiresAt=link.expiresAt, intervalSeconds=LINK_POLL_SECONDS)

    @router.post("/runtime/links/poll", response_model=RuntimeLinkState)
    def poll_link(body: RuntimeLinkPoll, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        now = datetime.now(timezone.utc)
        link = db.exec(select(RuntimeLink).where(RuntimeLink.pollHash == token_hash(body.pollToken)).with_for_update()).first()
        if not link:
            raise ApiError("notFound", "no such link")
        status = link_status(link, now)
        if status != "approved":
            return RuntimeLinkState(status=status)
        token = link.pairingToken
        link.pairingToken = None
        link.collectedAt = now
        link.updatedAt = now
        db.add(link)
        db.commit()
        return RuntimeLinkState(status="approved", pairingToken=token)

    @router.get("/teams/{teamId}/links/{code}", response_model=RuntimeLinkView)
    def show_link(teamId: str, code: str, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        team_access(db, current_caller(request, db, settings, mutating=False), teamId, "workspaceAdmin")
        link = pending_link(db, code)
        return RuntimeLinkView(userCode=link.userCode, deviceName=link.deviceName, status=link_status(link, datetime.now(timezone.utc)), expiresAt=link.expiresAt)

    @router.post("/teams/{teamId}/links/{code}/approve", response_model=WorkspaceView)
    def approve_link(teamId: str, code: str, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "workspaceAdmin")
        userKey = str(access.caller.user.id)
        clock = time.monotonic()
        recent = [t for t in approve_tries.get(userKey, []) if clock - t < 3600]
        if len(recent) >= APPROVE_TRIES_PER_HOUR:
            raise ApiError("tooManyAttempts", "too many link codes tried; wait an hour")
        approve_tries[userKey] = recent + [clock]
        link = pending_link(db, code)
        now = datetime.now(timezone.utc)
        if link.approvedAt:
            raise ApiError("conflict", "this computer is already linked")
        workspace = db.exec(select(Workspace).where(Workspace.teamId == access.team.id, Workspace.provider == WorkspaceProvider.ownCloud, Workspace.status == WorkspaceStatus.pending).order_by(Workspace.createdAt.desc())).first()
        if not workspace:
            workspace = Workspace(teamId=access.team.id, createdBy=access.caller.user.id, provider=WorkspaceProvider.ownCloud)
            db.add(workspace)
            db.flush()
        selection = selection_of(db, access.team.id)
        current = db.get(Workspace, selection.workspaceId) if selection else None
        if not selection:
            db.add(TeamWorkspaceSelection(teamId=access.team.id, workspaceId=workspace.id, selectedBy=access.caller.user.id))
        elif not current or current.status in (WorkspaceStatus.revoked, WorkspaceStatus.pending):
            selection.workspaceId = workspace.id
            selection.selectedBy = access.caller.user.id
            selection.selectedAt = now
            selection.generation += 1
            db.add(selection)
        pairing, token = issue_pairing(db, access.team.id, workspace, access.caller.user.id, link.challengeHash)
        link.teamId = access.team.id
        link.workspaceId = workspace.id
        link.approvedBy = access.caller.user.id
        link.approvedAt = now
        link.pairingToken = token
        link.updatedAt = now
        db.add(link)
        db.commit()
        db.refresh(workspace)
        approve_tries[userKey] = recent
        selection = selection_of(db, access.team.id)
        return workspace_view(workspace, selection.workspaceId if selection else None, bridges)

    @router.get("/runtime/dispatchKey")
    def dispatch_key(response: Response):
        response.headers["Cache-Control"] = "public, max-age=300"
        return {"algorithm": "ed25519", "publicKey": public_key(settings.dispatchSigningKey), "protocolVersion": PROTOCOL_VERSION, "bridgeUrl": settings.bridgePublicUrl}

    return router
