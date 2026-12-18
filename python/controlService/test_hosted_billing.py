import hashlib
import hmac
import json
import time

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel, select

from controlService import billingRoutes, hosted
from controlService.app import create_app
from controlService.db import make_engine
from controlService.hostedFly import HostedMachine
from controlService.models import Role, Team, TeamSubscription, Workspace, WorkspacePairing
from controlService.security import csrf_token, token_hash
from controlService.settings import CSRF_HEADER, SESSION_COOKIE
from controlService.test_console_routes import person
from controlService.test_hosted_origins import AcceptingMailer, settings

WEBHOOK_SECRET = "whsec_test"


class FakeFly:
    def __init__(self):
        self.provisioned: list[tuple[str, dict]] = []
        self.stopped: list[str] = []
        self.started: list[str] = []
        self.deleted: list[str] = []

    def delete_app(self, app):
        self.deleted.append(app)

    def provision(self, workspaceId, image, region, runtimeSecrets, memoryMb=1024, volumeGb=3):
        self.provisioned.append((workspaceId, runtimeSecrets))
        return HostedMachine(app=f"logw-{workspaceId.replace('-', '')[:20]}", machineId="m1", volumeId="v1", region=region)

    def stop(self, app):
        self.stopped.append(app)
        return 1

    def start(self, app):
        self.started.append(app)
        return 1


class FakeStripe:
    def __init__(self, key):
        self.key = key

    def checkout_url(self, plan, teamId, email, customer, returnUrl):
        return f"https://checkout.stripe.test/{plan.id}/{teamId}"

    def portal_url(self, customer, returnUrl):
        return f"https://billing.stripe.test/{customer}"

    def checkout_session(self, sessionId):
        return SESSIONS[sessionId]


SESSIONS: dict[str, dict] = {}


@pytest.fixture
def world(tmp_path: Path, monkeypatch):
    fly = FakeFly()
    monkeypatch.setattr(hosted, "FlyMachines", lambda *args, **kwargs: fly)
    monkeypatch.setattr(billingRoutes, "Stripe", FakeStripe)
    url = f"sqlite:///{tmp_path / 'hosted.db'}"
    engine = make_engine(url)
    SQLModel.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as db:
        team = Team(name="Team", slug="team")
        db.add(team)
        db.flush()
        tokens = {"owner": person(db, "owner@example.com", team, Role.owner)[0], "member": person(db, "member@example.com", team, Role.member)[0]}
        db.commit()
        teamId = str(team.id)
    ready = replace(settings(url), stripeSecretKey="sk_test", stripeWebhookSecret=WEBHOOK_SECRET, flyApiToken="FlyV1 test", hostedImage="registry.fly.io/log:hosted")
    app = create_app(ready, engine, AcceptingMailer())
    with TestClient(app, base_url="https://log.listeningkit.com") as client:
        yield {"app": client, "engine": engine, "teamId": teamId, "tokens": tokens, "fly": fly}


def call(world, who, method, path, body=None):
    token = world["tokens"][who]
    world["app"].cookies.set(SESSION_COOKIE, token)
    return world["app"].request(method, f"/api/v1/teams/{world['teamId']}/{path}", json=body, headers={CSRF_HEADER: csrf_token("sessionSecret", token)})


def stripe_post(world, event):
    payload = json.dumps(event).encode()
    stamp = int(time.time())
    signature = hmac.new(WEBHOOK_SECRET.encode(), f"{stamp}.".encode() + payload, hashlib.sha256).hexdigest()
    return world["app"].post("/api/v1/billing/stripeWebhook", content=payload, headers={"stripe-signature": f"t={stamp},v1={signature}", "content-type": "application/json"})


def paid(world, subscription="sub_1"):
    return stripe_post(world, {"id": f"evt_paid_{subscription}", "type": "checkout.session.completed", "data": {"object": {"client_reference_id": world["teamId"], "customer": "cus_1", "subscription": subscription, "metadata": {"plan": "solo"}}}})


def test_billing_lists_plans_and_only_an_owner_checks_out(world) -> None:
    view = call(world, "member", "GET", "billing").json()
    assert view["available"] is True and view["status"] == "none"
    assert [plan["id"] for plan in view["plans"]] == ["solo", "pro", "agency"]
    assert call(world, "member", "POST", "billing/checkout", {"plan": "solo"}).status_code == 403
    answer = call(world, "owner", "POST", "billing/checkout", {"plan": "solo"})
    assert answer.status_code == 200
    assert answer.json()["url"] == f"https://checkout.stripe.test/solo/{world['teamId']}"


def test_a_bad_signature_changes_nothing(world) -> None:
    answer = world["app"].post("/api/v1/billing/stripeWebhook", content=b'{"id":"evt_x"}', headers={"stripe-signature": "t=1,v1=00"})
    assert answer.status_code == 401
    with Session(world["engine"]) as db:
        assert db.exec(select(TeamSubscription)).all() == []


def test_a_hosted_workspace_needs_a_plan_then_provisions_with_a_one_time_pairing(world) -> None:
    refused = call(world, "owner", "POST", "workspaces", {"provider": "hosted"})
    assert refused.status_code == 403
    assert paid(world).status_code == 200
    assert call(world, "owner", "GET", "billing").json()["status"] == "active"
    made = call(world, "owner", "POST", "workspaces", {"provider": "hosted"})
    assert made.status_code == 201
    workspaceId = made.json()["id"]
    assert made.json()["provider"] == "hosted"
    [(provisionedId, runtimeSecrets)] = world["fly"].provisioned
    assert provisionedId == workspaceId
    assert runtimeSecrets["LOG_RUNTIME_ORIGIN"] == "https://mcp.listeningkit.com"
    with Session(world["engine"]) as db:
        pairing = db.exec(select(WorkspacePairing)).one()
        assert pairing.tokenHash == token_hash(runtimeSecrets["LOG_PAIRING_TOKEN"])
        assert pairing.challengeHash == hashlib.sha256(runtimeSecrets["LOG_PAIRING_PROOF"].encode()).hexdigest()
        workspace = db.get(Workspace, pairing.workspaceId)
        assert workspace.capabilitySummary["hosted"]["machineId"] == "m1"
        assert workspace.providerRuntimeId.startswith("logw-")
    assert call(world, "owner", "POST", "workspaces", {"provider": "hosted"}).status_code == 409
    assert call(world, "member", "POST", "workspaces", {"provider": "hosted"}).status_code == 403


def test_the_pairing_token_redeems_once_for_the_machine(world) -> None:
    paid(world)
    call(world, "owner", "POST", "workspaces", {"provider": "hosted"})
    [(_, runtimeSecrets)] = world["fly"].provisioned
    body = {"pairingToken": runtimeSecrets["LOG_PAIRING_TOKEN"], "challengeProof": runtimeSecrets["LOG_PAIRING_PROOF"], "installationId": runtimeSecrets["LOG_INSTALLATION_ID"]}
    first = world["app"].post("/api/v1/runtime/pair", json=body)
    assert first.status_code == 200 and first.json()["credential"]
    assert world["app"].post("/api/v1/runtime/pair", json=body).status_code == 401


def test_unpaid_stops_the_machine_paid_again_starts_it_cancel_stops(world) -> None:
    paid(world)
    call(world, "owner", "POST", "workspaces", {"provider": "hosted"})
    stripe_post(world, {"id": "evt_due", "type": "customer.subscription.updated", "data": {"object": {"id": "sub_1", "status": "past_due"}}})
    assert len(world["fly"].stopped) == 1
    assert call(world, "owner", "GET", "billing").json()["status"] == "pastDue"
    stripe_post(world, {"id": "evt_ok", "type": "customer.subscription.updated", "data": {"object": {"id": "sub_1", "status": "active"}}})
    assert len(world["fly"].started) == 1
    stripe_post(world, {"id": "evt_end", "type": "customer.subscription.deleted", "data": {"object": {"id": "sub_1", "status": "canceled"}}})
    assert len(world["fly"].stopped) == 2
    assert call(world, "owner", "GET", "billing").json()["status"] == "canceled"
    stripe_post(world, {"id": "evt_end", "type": "customer.subscription.deleted", "data": {"object": {"id": "sub_1"}}})
    assert len(world["fly"].stopped) == 2


def test_a_late_checkout_never_turns_a_canceled_plan_back_on(world) -> None:
    paid(world)
    call(world, "owner", "POST", "workspaces", {"provider": "hosted"})
    stripe_post(world, {"id": "evt_gone", "type": "customer.subscription.deleted", "data": {"object": {"id": "sub_1", "status": "canceled"}}})
    assert call(world, "owner", "GET", "billing").json()["status"] == "canceled"
    stripe_post(world, {"id": "evt_late", "type": "checkout.session.completed", "data": {"object": {"client_reference_id": world["teamId"], "customer": "cus_1", "subscription": "sub_1", "metadata": {"plan": "solo"}}}})
    assert call(world, "owner", "GET", "billing").json()["status"] == "canceled"
    assert len(world["fly"].started) == 0
    stripe_post(world, {"id": "evt_new", "type": "checkout.session.completed", "data": {"object": {"client_reference_id": world["teamId"], "customer": "cus_1", "subscription": "sub_2", "metadata": {"plan": "pro"}}}})
    assert call(world, "owner", "GET", "billing").json()["status"] == "active"


def test_hosted_is_unavailable_without_its_settings(tmp_path: Path) -> None:
    url = f"sqlite:///{tmp_path / 'bare.db'}"
    engine = make_engine(url)
    SQLModel.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as db:
        team = Team(name="Team", slug="team")
        db.add(team)
        db.flush()
        token = person(db, "owner@example.com", team, Role.owner)[0]
        db.commit()
        teamId = str(team.id)
    with TestClient(create_app(settings(url), engine, AcceptingMailer()), base_url="https://log.listeningkit.com") as client:
        client.cookies.set(SESSION_COOKIE, token)
        headers = {CSRF_HEADER: csrf_token("sessionSecret", token)}
        assert client.get(f"/api/v1/teams/{teamId}/billing").json()["available"] is False
        assert client.post(f"/api/v1/teams/{teamId}/workspaces", json={"provider": "hosted"}, headers=headers).status_code == 501


def test_revoking_a_hosted_workspace_deletes_its_machine(world) -> None:
    paid(world)
    workspaceId = call(world, "owner", "POST", "workspaces", {"provider": "hosted"}).json()["id"]
    assert call(world, "member", "POST", f"workspaces/{workspaceId}/revoke").status_code == 403
    assert call(world, "owner", "POST", f"workspaces/{workspaceId}/revoke").status_code == 204
    assert world["fly"].deleted == [f"logw-{workspaceId.replace('-', '')[:20]}"]
    assert call(world, "owner", "POST", "workspaces", {"provider": "hosted"}).status_code == 201


def test_the_return_from_checkout_turns_the_plan_on_at_once(world) -> None:
    SESSIONS["cs_paid"] = {"id": "cs_paid", "client_reference_id": world["teamId"], "status": "complete", "payment_status": "paid", "customer": "cus_9", "subscription": "sub_9", "metadata": {"plan": "pro"}}
    SESSIONS["cs_open"] = {"id": "cs_open", "client_reference_id": world["teamId"], "status": "open", "payment_status": "unpaid", "metadata": {"plan": "pro"}}
    SESSIONS["cs_other"] = {"id": "cs_other", "client_reference_id": "someoneElse", "status": "complete", "payment_status": "paid", "metadata": {"plan": "pro"}}
    assert call(world, "member", "POST", "billing/confirm", {"sessionId": "cs_paid"}).status_code == 403
    assert call(world, "owner", "POST", "billing/confirm", {"sessionId": "cs_open"}).status_code == 409
    assert call(world, "owner", "POST", "billing/confirm", {"sessionId": "cs_other"}).status_code == 403
    assert call(world, "owner", "GET", "billing").json()["status"] == "none"
    view = call(world, "owner", "POST", "billing/confirm", {"sessionId": "cs_paid"}).json()
    assert view["status"] == "active" and view["plan"] == "pro"
    again = call(world, "owner", "POST", "billing/confirm", {"sessionId": "cs_paid"}).json()
    assert again["status"] == "active"


def test_a_paid_cloud_machine_becomes_the_team_workspace(world) -> None:
    own = call(world, "owner", "POST", "workspaces", {"provider": "ownCloud"})
    assert own.status_code == 201
    assert [entry["selected"] for entry in call(world, "owner", "GET", "workspaces").json()] == [True]
    assert paid(world).status_code == 200
    made = call(world, "owner", "POST", "workspaces", {"provider": "hosted"})
    assert made.status_code == 201
    chosen = {entry["provider"]: entry["selected"] for entry in call(world, "owner", "GET", "workspaces").json()}
    assert chosen == {"ownCloud": False, "hosted": True}


def test_a_stripe_refusal_is_a_plain_answer_not_a_crash(world, monkeypatch) -> None:
    from controlService.stripeBilling import StripeError

    def refuse(self, customer, returnUrl):
        raise StripeError("stripe billing_portal/sessions: Permission denied")

    monkeypatch.setattr(FakeStripe, "portal_url", refuse)
    assert paid(world).status_code == 200
    answer = call(world, "owner", "POST", "billing/portal")
    assert answer.status_code == 501
    assert answer.json()["code"] == "providerUnavailable"
