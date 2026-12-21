import re
import secrets
from dataclasses import dataclass

import httpx

MACHINES_API = "https://api.machines.dev/v1"
GRAPHQL_API = "https://api.fly.io/graphql"
APP_SUFFIX = re.compile(r"^[a-z0-9]{8,24}$")


class FlyError(RuntimeError):
    pass


@dataclass(frozen=True)
class HostedMachine:
    app: str
    machineId: str
    volumeId: str
    region: str


def app_name(workspaceId: str) -> str:
    suffix = workspaceId.replace("-", "")[:20].lower()
    if not APP_SUFFIX.match(suffix):
        raise FlyError("the workspace id does not make a fly app name")
    return f"logw-{suffix}"


def new_secret() -> str:
    return secrets.token_urlsafe(32)


class FlyMachines:
    def __init__(self, token: str, org: str = "personal", client: httpx.Client | None = None):
        self.token = token
        self.org = org
        self.client = client or httpx.Client(timeout=90)

    def _machines(self, method: str, path: str, body: dict | None = None, ok: tuple[int, ...] = (200, 201)) -> dict | list:
        answer = self.client.request(method, f"{MACHINES_API}{path}", json=body, headers={"Authorization": self.token})
        if answer.status_code not in ok:
            raise FlyError(f"fly {method} {path}: {answer.status_code} {answer.text[:300]}")
        return answer.json() if answer.content else {}

    def _graphql(self, query: str, variables: dict) -> dict:
        answer = self.client.post(GRAPHQL_API, json={"query": query, "variables": variables}, headers={"Authorization": self.token})
        body = answer.json()
        if body.get("errors"):
            raise FlyError("fly graphql: " + "; ".join(error.get("message", "") for error in body["errors"]))
        return body.get("data") or {}

    def create_app(self, app: str) -> None:
        self._machines("POST", "/apps", {"app_name": app, "org_slug": self.org})

    def set_secrets(self, app: str, values: dict[str, str]) -> None:
        self._graphql(
            "mutation($input: SetSecretsInput!) { setSecrets(input: $input) { app { name } } }",
            {"input": {"appId": app, "secrets": [{"key": key, "value": value} for key, value in values.items()], "replaceAll": False}},
        )

    def create_volume(self, app: str, region: str, sizeGb: int) -> str:
        return str(self._machines("POST", f"/apps/{app}/volumes", {"name": "loghome", "region": region, "size_gb": sizeGb, "encrypted": True})["id"])

    def create_machine(self, app: str, region: str, image: str, volumeId: str, memoryMb: int) -> str:
        config = {
            "image": image,
            "guest": {"cpu_kind": "shared", "cpus": 1, "memory_mb": memoryMb},
            "mounts": [{"volume": volumeId, "path": "/data"}],
            "restart": {"policy": "always"},
        }
        return str(self._machines("POST", f"/apps/{app}/machines", {"region": region, "config": config})["id"])

    def wait_started(self, app: str, machineId: str, seconds: int = 60) -> None:
        self._machines("GET", f"/apps/{app}/machines/{machineId}/wait?state=started&timeout={seconds}")

    def machines(self, app: str) -> list[dict]:
        found = self._machines("GET", f"/apps/{app}/machines", ok=(200, 404))
        return found if isinstance(found, list) else []

    def stop(self, app: str) -> int:
        rows = self.machines(app)
        for row in rows:
            if row.get("state") != "stopped":
                self._machines("POST", f"/apps/{app}/machines/{row['id']}/stop", {})
        return len(rows)

    def start(self, app: str) -> int:
        rows = self.machines(app)
        for row in rows:
            if row.get("state") != "started":
                self._machines("POST", f"/apps/{app}/machines/{row['id']}/start", {})
        return len(rows)

    def hosted_apps(self) -> list[str]:
        found = self._machines("GET", f"/apps?org_slug={self.org}")
        rows = found.get("apps", []) if isinstance(found, dict) else []
        return sorted(str(row["name"]) for row in rows if str(row.get("name", "")).startswith("logw-"))

    def roll_image(self, app: str, image: str) -> list[tuple[str, str]]:
        rolled: list[tuple[str, str]] = []
        for row in self.machines(app):
            config = dict(row.get("config") or {})
            if config.get("image") == image:
                rolled.append((str(row["id"]), "alreadyCurrent"))
                continue
            config["image"] = image
            stopped = row.get("state") != "started"
            self._machines("POST", f"/apps/{app}/machines/{row['id']}", {"config": config, "skip_launch": stopped})
            rolled.append((str(row["id"]), "updatedStopped" if stopped else "updatedRestarted"))
        return rolled

    def delete_app(self, app: str) -> None:
        self._machines("DELETE", f"/apps/{app}?force=true", ok=(200, 202, 204, 404))

    def provision(self, workspaceId: str, image: str, region: str, runtimeSecrets: dict[str, str], memoryMb: int = 1024, volumeGb: int = 3) -> HostedMachine:
        app = app_name(workspaceId)
        self.create_app(app)
        try:
            self.set_secrets(app, {**runtimeSecrets, "LOG_STORE_PASSPHRASE": new_secret()})
            volumeId = self.create_volume(app, region, volumeGb)
            machineId = self.create_machine(app, region, image, volumeId, memoryMb)
            self.wait_started(app, machineId)
            return HostedMachine(app=app, machineId=machineId, volumeId=volumeId, region=region)
        except Exception:
            try:
                self.delete_app(app)
            except Exception:
                pass
            raise
