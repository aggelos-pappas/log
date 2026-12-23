from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.engine import Engine
from sqlmodel import Session, select

from controlService.access import current_caller, parse_id, team_access
from controlService.errors import ApiError
from controlService.hosted import settle_hosted, subscription_of
from controlService.models import StripeEvent, SubscriptionStatus, TeamSubscription
from controlService.security import aware
from controlService.settings import Settings
from controlService.stripeBilling import PLANS, Stripe, StripeError, cancels_at, paid_plan, period_end, plan_of, verify_webhook
from controlService.views import BillingCheckout, BillingConfirm, BillingLink, BillingView, PlanView

NO_STORE = {"Cache-Control": "no-store"}
STRIPE_STATUS = {"active": SubscriptionStatus.active, "trialing": SubscriptionStatus.active, "past_due": SubscriptionStatus.pastDue, "unpaid": SubscriptionStatus.pastDue, "paused": SubscriptionStatus.pastDue, "incomplete": SubscriptionStatus.none, "incomplete_expired": SubscriptionStatus.canceled, "canceled": SubscriptionStatus.canceled}


def billing_view(settings: Settings, subscription: TeamSubscription | None) -> BillingView:
    return BillingView(
        available=settings.hostedReady,
        plan=subscription.plan if subscription else None,
        status=(subscription.status if subscription else SubscriptionStatus.none).value,
        currentPeriodEnd=aware(subscription.currentPeriodEnd) if subscription else None,
        cancelsAt=aware(subscription.cancelsAt) if subscription else None,
        plans=[PlanView(id=plan.id, name=plan.name, monthlyUsd=plan.monthlyUsd, accounts=plan.accounts) for plan in PLANS],
    )


def billing_router(settings: Settings, open_db, engine: Engine, stripe: Stripe | None = None) -> APIRouter:
    router = APIRouter()

    def stripe_client() -> Stripe:
        if not settings.hostedReady:
            raise ApiError("providerUnavailable", "hosted log billing is not set up on this service")
        return stripe or Stripe(settings.stripeSecretKey or "")

    @router.get("/teams/{teamId}/billing", response_model=BillingView)
    def get_billing(teamId: str, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=False), teamId)
        subscription = subscription_of(db, access.team.id)
        if settings.hostedReady and period_unknown(subscription):
            refresh_period(db, stripe_client(), subscription)
        return billing_view(settings, subscription)

    @router.post("/teams/{teamId}/billing/checkout", response_model=BillingLink)
    def checkout(teamId: str, body: BillingCheckout, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "teamAdmin")
        plan = plan_of(body.plan)
        if not plan:
            raise ApiError("invalidInput", "pick solo, pro or agency")
        subscription = subscription_of(db, access.team.id)
        if subscription and subscription.status == SubscriptionStatus.active:
            raise ApiError("conflict", "this team already has a plan: change it from billing")
        if subscription and subscription.status == SubscriptionStatus.pastDue:
            raise ApiError("conflict", "this team has a payment due: update the card in billing, not a second plan")
        url = stripe_client().checkout_url(plan, str(access.team.id), access.caller.user.email, subscription.stripeCustomerId if subscription else None, f"{settings.consoleOrigin}/console/start")
        return BillingLink(url=url)

    @router.post("/teams/{teamId}/billing/confirm", response_model=BillingView)
    async def confirm(teamId: str, body: BillingConfirm, request: Request, response: Response):
        response.headers.update(NO_STORE)

        def team_of() -> UUID:
            with Session(engine) as db:
                return team_access(db, current_caller(request, db, settings, mutating=True), teamId, "teamAdmin").team.id

        team = await run_in_threadpool(team_of)
        session = await run_in_threadpool(stripe_client().checkout_session, body.sessionId)
        if session.get("client_reference_id") != str(team):
            raise ApiError("forbidden", "that checkout belongs to another team")
        if session.get("status") != "complete" or session.get("payment_status") not in ("paid", "no_payment_required"):
            raise ApiError("conflict", "that checkout is not paid yet")
        await run_in_threadpool(apply_event, engine, settings, {"id": f"confirm_{body.sessionId}", "type": "checkout.session.completed", "data": {"object": session}})
        with Session(engine) as db:
            return billing_view(settings, subscription_of(db, team))

    @router.post("/teams/{teamId}/billing/portal", response_model=BillingLink)
    def portal(teamId: str, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "teamAdmin")
        subscription = subscription_of(db, access.team.id)
        if not subscription or not subscription.stripeCustomerId:
            raise ApiError("notFound", "this team has no billing yet")
        return BillingLink(url=stripe_client().portal_url(subscription.stripeCustomerId, f"{settings.consoleOrigin}/console/subscription"))

    @router.post("/billing/stripeWebhook")
    async def stripe_webhook(request: Request):
        if not settings.stripeWebhookSecret:
            raise ApiError("providerUnavailable")
        event = verify_webhook(settings.stripeWebhookSecret, await request.body(), request.headers.get("stripe-signature"))
        if not event:
            raise ApiError("unauthenticated", "the stripe signature does not verify")
        await run_in_threadpool(apply_event, engine, settings, event)
        return {"received": True}

    return router


def moment(stamp: int | None) -> datetime | None:
    return datetime.fromtimestamp(stamp, timezone.utc) if stamp else None


def period_unknown(subscription: TeamSubscription | None) -> bool:
    if not subscription or subscription.status != SubscriptionStatus.active or not subscription.stripeSubscriptionId:
        return False
    end = aware(subscription.currentPeriodEnd)
    return end is None or end <= datetime.now(timezone.utc)


def refresh_period(db: Session, stripe: Stripe, subscription: TeamSubscription) -> None:
    try:
        found = stripe.subscription(subscription.stripeSubscriptionId or "")
    except StripeError:
        return
    if found.get("status") not in ("active", "trialing"):
        return
    keep_terms(subscription, found)
    db.add(subscription)
    db.commit()
    db.refresh(subscription)


def keep_terms(subscription: TeamSubscription, found: dict) -> None:
    plan = paid_plan(found)
    if plan:
        subscription.plan = plan.id
    subscription.currentPeriodEnd = moment(period_end(found)) or subscription.currentPeriodEnd
    subscription.cancelsAt = moment(cancels_at(found))


def apply_event(engine: Engine, settings: Settings, event: dict) -> None:
    teamId = record_event(engine, event)
    if teamId is not None:
        try:
            settle_hosted(engine, settings, teamId)
        except Exception as error:
            raise ApiError("hostedMachineUnreached", "the hosted machine did not answer, so this event stays open for the next delivery") from error
    with Session(engine) as db:
        kept = db.get(StripeEvent, event["id"])
        if kept and kept.settledAt is None:
            kept.settledAt = datetime.now(timezone.utc)
            db.add(kept)
            db.commit()


def event_subscription(db: Session, event: dict) -> tuple[UUID | None, TeamSubscription | None]:
    obj = (event.get("data") or {}).get("object") or {}
    kind = event.get("type")
    if kind == "checkout.session.completed":
        teamId = obj.get("client_reference_id") or (obj.get("metadata") or {}).get("teamId")
        team = parse_id(teamId) if teamId else None
        return team, db.get(TeamSubscription, team) if team else None
    if kind in ("customer.subscription.updated", "customer.subscription.deleted"):
        subscription = db.exec(select(TeamSubscription).where(TeamSubscription.stripeSubscriptionId == obj.get("id"))).first()
        return (subscription.teamId if subscription else None), subscription
    return None, None


def record_event(engine: Engine, event: dict) -> UUID | None:
    now = datetime.now(timezone.utc)
    obj = (event.get("data") or {}).get("object") or {}
    kind = event.get("type")
    with Session(engine) as db:
        kept = db.get(StripeEvent, event["id"])
        if kept and kept.settledAt is not None:
            return None
        team, subscription = event_subscription(db, event)
        if kept:
            return team
        db.add(StripeEvent(id=event["id"], type=kind or ""))
        if team is None:
            db.commit()
            return None
        subscription = subscription or TeamSubscription(teamId=team)
        was = subscription.status
        plan = (obj.get("metadata") or {}).get("plan")
        if kind == "checkout.session.completed" and was == SubscriptionStatus.canceled and obj.get("subscription") and obj.get("subscription") == subscription.stripeSubscriptionId:
            pass
        elif kind == "checkout.session.completed":
            subscription.plan = plan or subscription.plan
            subscription.stripeCustomerId = obj.get("customer") or subscription.stripeCustomerId
            subscription.stripeSubscriptionId = obj.get("subscription") or subscription.stripeSubscriptionId
            subscription.status = SubscriptionStatus.active
            subscription.currentPeriodEnd = None
            subscription.cancelsAt = None
        else:
            subscription.status = SubscriptionStatus.canceled if kind == "customer.subscription.deleted" else STRIPE_STATUS.get(obj.get("status", ""), was)
            keep_terms(subscription, obj)
        subscription.updatedAt = now
        changed = (subscription.status == SubscriptionStatus.active) != (was == SubscriptionStatus.active)
        db.add(subscription)
        db.commit()
        return team if changed else None
