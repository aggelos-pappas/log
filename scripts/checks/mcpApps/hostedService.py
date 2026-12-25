import base64
import json
import os
import sys
from datetime import datetime, timedelta, timezone

import uvicorn
from sqlmodel import Session, SQLModel

from controlService.app import create_app
from controlService.db import make_engine
from controlService.models import Membership, OauthAccessToken, OauthClient, OauthGrant, Role, Team, User, WebsiteSession
from controlService.security import csrf_token, new_token, token_hash
from controlService.settings import SCOPES, load_settings


def seeded(engine, sessionSecret: str, resource: str) -> dict:
    later = datetime.now(timezone.utc) + timedelta(hours=2)
    access, website = new_token(), new_token()
    with Session(engine, expire_on_commit=False) as db:
        team = Team(name="Bench team", slug="benchTeam")
        user = User(email="owner@example.com", emailCanonical="owner@example.com", emailVerifiedAt=datetime.now(timezone.utc))
        client = OauthClient(clientId="benchClient", name="Bench client", redirectUris=["http://127.0.0.1:1/callback"])
        db.add_all([team, user, client])
        db.flush()
        db.add(Membership(teamId=team.id, userId=user.id, role=Role.owner))
        db.add(WebsiteSession(userId=user.id, tokenHash=token_hash(website), selectedTeamId=team.id, issuedTokenVersion=user.tokenVersion, expiresAt=later))
        grant = OauthGrant(userId=user.id, teamId=team.id, clientId=client.id, resource=resource, scopes=list(SCOPES), authzVersion=team.authzVersion)
        db.add(grant)
        db.flush()
        db.add(OauthAccessToken(tokenHash=token_hash(access), grantId=grant.id, expiresAt=later))
        db.commit()
        return {"teamId": str(team.id), "accessToken": access, "session": website, "csrf": csrf_token(sessionSecret, website)}


def main(database: str, port: int) -> None:
    os.environ.update({
        "APP_ORIGIN": f"http://127.0.0.1:{port}",
        "DATABASE_URL": f"sqlite:///{database}",
        "SESSION_SECRET": new_token(),
        "OTP_PEPPER": new_token(),
        "DISPATCH_SIGNING_KEY": base64.b64encode(os.urandom(32)).decode(),
    })
    settings = load_settings()
    engine = make_engine(settings.databaseUrl)
    SQLModel.metadata.create_all(engine)
    print(json.dumps(seeded(engine, settings.sessionSecret, settings.mcpResourceUrl)), flush=True)
    uvicorn.run(create_app(settings, engine), host="127.0.0.1", port=port, log_level="warning")


main(sys.argv[1], int(sys.argv[2]))
