from anyio import to_thread
from fastapi import APIRouter, Query, Request, Response
from pydantic import Field
from sqlalchemy.engine import Engine
from sqlmodel import Session

from controlService.access import current_caller, team_access
from controlService.dispatcher import Actor, Dispatcher
from controlService.errors import ApiError
from controlService.hosted import hosted_limit
from controlService.settings import Settings
from controlService.views import Strict

NO_STORE = {"Cache-Control": "no-store"}

RUNTIME_ERRORS = {
    "consoleInputInvalid",
    "liveNotConfirmed",
    "credentialInputInvalid",
    "credentialRejected",
    "credentialRateLimited",
    "credentialValidationUnavailable",
    "credentialSaveUnconfirmed",
    "browserProviderUnavailable",
    "accountNotFound",
    "accountCheckBusy",
    "accountCheckStopped",
    "accountDeactivated",
    "browserCheckRequired",
    "signInInputInvalid",
    "cookieSignInUnavailable",
    "passwordSignInUnavailable",
    "cookiesIncomplete",
    "signInRouteUnavailable",
    "sessionSaveUnconfirmed",
    "usageRangeInvalid",
    "consolePlatformInvalid",
    "browserMissing",
    "browserViewerUnavailable",
    "browserGenerationChanged",
    "browserBusy",
    "browserStateChanged",
    "browserInputStopped",
    "browserInputInvalid",
    "browserInputFailed",
    "browserCheckUnresolved",
    "browserOperationRefused",
    "signInLinkInvalid",
    "signInLinkNotYours",
}

BROWSER_OPERATIONS = {"state": "browserState", "open": "browserOpen", "frame": "browserFrame", "input": "browserInput", "action": "browserAction", "saveState": "browserSaveState", "close": "browserClose"}

PENDING_STATES = {"dispatched", "accepted", "running"}


class CredentialsSave(Strict):
    provider: str = Field(min_length=1, max_length=40, pattern=r"^[a-zA-Z][a-zA-Z0-9]*$")
    values: dict[str, str] = Field(max_length=3)


class CredentialsRead(Strict):
    provider: str = Field(min_length=1, max_length=40, pattern=r"^[a-zA-Z][a-zA-Z0-9]*$")


class AccountCheck(Strict):
    accountId: str = Field(min_length=24, max_length=24, pattern=r"^[a-f0-9]{24}$")


class AccountBrowser(Strict):
    accountId: str = Field(min_length=24, max_length=24, pattern=r"^[a-f0-9]{24}$")
    browser: str = Field(min_length=1, max_length=20, pattern=r"^[a-zA-Z]+$")


class BrowserIdentity(Strict):
    userAgent: str = Field(min_length=10, max_length=512)
    secChUa: str | None = Field(default=None, max_length=512)
    secChUaMobile: str | None = Field(default=None, pattern=r"^\?[01]$")
    secChUaPlatform: str | None = Field(default=None, max_length=64)
    acceptLanguage: str | None = Field(default=None, max_length=256)


class AccountSignIn(Strict):
    platform: str = Field(min_length=1, max_length=20, pattern=r"^[a-z]+$")
    method: str = Field(pattern=r"^(cookies|password|browser|code)$")
    account: str = Field(min_length=1, max_length=120)
    cookies: str | None = Field(default=None, max_length=65536)
    username: str | None = Field(default=None, max_length=320)
    password: str | None = Field(default=None, max_length=1024)
    challengeId: str | None = Field(default=None, pattern=r"^[0-9a-f]{32}$")
    answer: str | None = Field(default=None, max_length=320)
    source: str | None = Field(default=None, pattern=r"^browser$")
    browser: BrowserIdentity | None = None


class SignInLinkOpen(Strict):
    token: str = Field(min_length=32, max_length=64, pattern=r"^[A-Za-z0-9_-]{32,64}$")


class BrowserRequest(Strict):
    accountId: str = Field(min_length=24, max_length=24, pattern=r"^[a-f0-9]{24}$")
    generation: str | None = Field(default=None, max_length=64, pattern=r"^[a-f0-9]{1,64}$")
    revision: str | None = Field(default=None, max_length=64, pattern=r"^[a-f0-9]{1,64}$")
    action: str | None = Field(default=None, pattern=r"^(back|reload|verify|resolve|linkProfile)$")
    event: dict | None = None
    confirmLive: bool | None = None


def answer_of(view) -> dict | list:
    if view.state == "succeeded" and isinstance(view.result, (dict, list)):
        return view.result
    code = str((view.error or {}).get("code") or "") if isinstance(view.error, dict) else ""
    if view.state == "failed" and code in RUNTIME_ERRORS:
        raise ApiError(code)
    if view.state == "failed" and code == "toolFailed":
        raise ApiError("consoleOperationUnknown", "update log in your workspace, then try again")
    if view.state in PENDING_STATES:
        raise ApiError("operationPending", "your workspace is still working on it")
    raise ApiError("workspaceOffline", "the workspace did not answer in time")


def adds_account(body: AccountSignIn, accounts: list[dict]) -> bool:
    platform = "twitter" if body.platform == "x" else body.platform
    mine = [entry for entry in accounts if entry.get("platform") == platform]
    if body.source == "browser":
        return not mine
    return not any(str(entry.get("name") or "").lower() == body.account.lower() for entry in mine)


def console_router(settings: Settings, engine: Engine, dispatcher: Dispatcher) -> APIRouter:
    router = APIRouter()

    def actor_of(request: Request, teamId: str, mutating: bool) -> Actor:
        with Session(engine, expire_on_commit=False) as db:
            access = team_access(db, current_caller(request, db, settings, mutating=mutating), teamId)
            return Actor(teamId=access.team.id, userId=access.caller.user.id)

    async def relay(request: Request, response: Response, teamId: str, tool: str, args: dict, mutating: bool):
        response.headers.update(NO_STORE)
        actor = await to_thread.run_sync(actor_of, request, teamId, mutating)
        return answer_of(await dispatcher.run_console(actor, tool, args))

    def limit_of(actor: Actor) -> int | None:
        with Session(engine) as db:
            return hosted_limit(db, actor.teamId)

    async def check_limit(request: Request, teamId: str, body: AccountSignIn) -> None:
        actor = await to_thread.run_sync(actor_of, request, teamId, True)
        limit = await to_thread.run_sync(limit_of, actor)
        if limit is None:
            return
        view = answer_of(await dispatcher.run_console(actor, "connectionsList", {}))
        accounts = [entry for entry in (view.get("accounts") if isinstance(view, dict) else None) or [] if isinstance(entry, dict)]
        signedIn = sum(1 for entry in accounts if entry.get("state") == "loggedIn")
        if signedIn >= limit and adds_account(body, accounts):
            raise ApiError("planLimitReached", f"your plan covers {limit} accounts: change plan in Billing to add more")

    @router.get("/teams/{teamId}/console/connections")
    async def connections(teamId: str, request: Request, response: Response):
        return await relay(request, response, teamId, "connectionsList", {}, False)

    @router.get("/teams/{teamId}/console/platforms")
    async def platforms(teamId: str, request: Request, response: Response, platform: str | None = Query(default=None, pattern=r"^[A-Za-z]{1,32}$")):
        return await relay(request, response, teamId, "platformsList", {"platform": platform} if platform else {}, False)

    @router.get("/teams/{teamId}/console/usage")
    async def usage(teamId: str, request: Request, response: Response, days: int = Query(default=30, ge=1, le=30)):
        return await relay(request, response, teamId, "usage", {"days": days}, False)

    @router.get("/teams/{teamId}/console/events")
    async def events(teamId: str, request: Request, response: Response):
        return await relay(request, response, teamId, "events", {}, False)

    @router.post("/teams/{teamId}/console/credentials")
    async def credentials_save(teamId: str, body: CredentialsSave, request: Request, response: Response):
        return await relay(request, response, teamId, "credentialsSave", {"provider": body.provider, "values": body.values}, True)

    @router.post("/teams/{teamId}/console/credentials/read")
    async def credentials_read(teamId: str, body: CredentialsRead, request: Request, response: Response):
        return await relay(request, response, teamId, "credentialsRead", {"provider": body.provider}, True)

    @router.post("/teams/{teamId}/console/accountCheck")
    async def account_check(teamId: str, body: AccountCheck, request: Request, response: Response):
        return await relay(request, response, teamId, "accountCheck", {"accountId": body.accountId}, True)

    @router.post("/teams/{teamId}/console/accountBrowser")
    async def account_browser(teamId: str, body: AccountBrowser, request: Request, response: Response):
        return await relay(request, response, teamId, "accountBrowser", {"accountId": body.accountId, "browser": body.browser}, True)

    @router.post("/teams/{teamId}/console/signIn")
    async def sign_in(teamId: str, body: AccountSignIn, request: Request, response: Response):
        if body.method != "code":
            await check_limit(request, teamId, body)
        return await relay(request, response, teamId, "accountSignIn", body.model_dump(exclude_none=True), True)

    @router.post("/teams/{teamId}/console/signInLink")
    async def sign_in_link(teamId: str, body: SignInLinkOpen, request: Request, response: Response):
        return await relay(request, response, teamId, "signInLinkOpen", {"token": body.token}, True)

    @router.post("/teams/{teamId}/console/browser/{operation}")
    async def browser(teamId: str, operation: str, body: BrowserRequest, request: Request, response: Response):
        tool = BROWSER_OPERATIONS.get(operation)
        if not tool:
            raise ApiError("notFound")
        return await relay(request, response, teamId, tool, body.model_dump(exclude_none=True), True)

    return router
