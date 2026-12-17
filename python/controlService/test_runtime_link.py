import hashlib
import secrets

from sqlmodel import Session, select

from controlService.models import RuntimeLink, Workspace, WorkspaceProvider
from controlService.test_hosted_billing import call, world


def started(world, proof):
    answer = world["app"].post("/api/v1/runtime/links", json={"challengeHash": hashlib.sha256(proof.encode()).hexdigest(), "deviceName": "Mandeep's laptop; rm -rf"})
    assert answer.status_code == 201
    return answer.json()


def test_a_computer_links_with_one_approval_and_pairs_with_its_own_proof(world) -> None:
    proof = secrets.token_urlsafe(32)
    link = started(world, proof)
    assert len(link["userCode"]) == 9 and link["userCode"][4] == "-"
    assert link["verifyUrl"].endswith(f"/console/link?code={link['userCode']}")
    assert world["app"].post("/api/v1/runtime/links/poll", json={"pollToken": link["pollToken"]}).json() == {"status": "pending", "pairingToken": None}
    shown = call(world, "owner", "GET", f"links/{link['userCode'].lower().replace('-', '')}").json()
    assert shown["deviceName"] == "Mandeep's laptop rm -rf" and shown["status"] == "pending"
    approved = call(world, "owner", "POST", f"links/{link['userCode']}/approve")
    assert approved.status_code == 200
    assert approved.json()["provider"] == "ownCloud" and approved.json()["selected"] is True
    first = world["app"].post("/api/v1/runtime/links/poll", json={"pollToken": link["pollToken"]}).json()
    assert first["status"] == "approved" and first["pairingToken"]
    again = world["app"].post("/api/v1/runtime/links/poll", json={"pollToken": link["pollToken"]}).json()
    assert again == {"status": "collected", "pairingToken": None}
    wrong = world["app"].post("/api/v1/runtime/pair", json={"pairingToken": first["pairingToken"], "challengeProof": secrets.token_urlsafe(32), "installationId": "11111111-1111-4111-8111-111111111111"})
    assert wrong.status_code == 401
    paired = world["app"].post("/api/v1/runtime/pair", json={"pairingToken": first["pairingToken"], "challengeProof": proof, "installationId": "11111111-1111-4111-8111-111111111111"})
    assert paired.status_code == 200 and paired.json()["workspaceId"] == approved.json()["id"]
    with Session(world["engine"]) as db:
        assert db.exec(select(RuntimeLink)).one().pairingToken is None


def test_a_second_link_reuses_the_never_connected_computer_workspace(world) -> None:
    for _ in range(2):
        link = started(world, secrets.token_urlsafe(32))
        assert call(world, "owner", "POST", f"links/{link['userCode']}/approve").status_code == 200
    with Session(world["engine"]) as db:
        assert len(db.exec(select(Workspace).where(Workspace.provider == WorkspaceProvider.ownCloud)).all()) == 1


def test_only_an_admin_approves_and_codes_cannot_be_guessed_forever(world) -> None:
    link = started(world, secrets.token_urlsafe(32))
    assert call(world, "member", "POST", f"links/{link['userCode']}/approve").status_code == 403
    for _ in range(10):
        assert call(world, "owner", "POST", "links/ZZZZ-ZZZZ/approve").status_code == 404
    assert call(world, "owner", "POST", f"links/{link['userCode']}/approve").status_code == 429
    assert world["app"].post("/api/v1/runtime/links", json={"challengeHash": "nothex", "deviceName": "x"}).status_code == 400
