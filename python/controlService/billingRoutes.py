from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from sqlalchemy.engine import Engine
from sqlmodel import Session, select

from controlService.access import current_caller, parse_id, team_access
from controlService.errors import ApiError
from controlService.hosted import set_hosted_running, subscription_of
from controlService.models import StripeEvent, SubscriptionStatus, TeamSubscription
from controlService.settings import Settings
from controlService.stripeBilling import PLANS, Stripe, plan_of, verify_webhook
from controlService.views import BillingCheckout, BillingLink, BillingView, PlanView

NO_STORE = {"Cache-Control": "no-store"}
STRIPE_STATUS = {"active": SubscriptionStatus.active, "trialing": SubscriptionStatus.active, "past_due": SubscriptionStatus.pastDue, "unpaid": SubscriptionStatus.pastDue, "paused": SubscriptionStatus.pastDue, "incomplete": SubscriptionStatus.none, "incomplete_expired": SubscriptionStatus.canceled, "canceled": SubscriptionStatus.canceled}


def billing_view(settings: Settings, subscription: TeamSubscription | None) -> BillingView:
    return BillingView(
        available=settings.hostedReady,
        plan=subscription.plan if subscription else None,
        status=(subscription.status if subscription else SubscriptionStatus.none).value,
        currentPeriodEnd=subscription.currentPeriodEnd if subscription else None,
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
        return billing_view(settings, subscription_of(db, access.team.id))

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
        url = stripe_client().checkout_url(plan, str(access.team.id), access.caller.user.email, subscription.stripeCustomerId if subscription else None, f"{settings.consoleOrigin}/console/subscription")
        return BillingLink(url=url)

    @router.post("/teams/{teamId}/billing/portal", response_model=BillingLink)
    def portal(teamId: str, request: Request, response: Response, db: Session = Depends(open_db)):
        response.headers.update(NO_STORE)
        access = team_access(db, current_caller(request, db, settings, mutating=True), teamId, "teamAdmin")
        subscription = subscription_of(db, access.team.id)
        if not subscription or not subscription.stripeCustomerId:
            raise ApiError("notFound", "this team has no billing yet")
        return BillingLink(url=stripe_client().portal_url(subscription.stripeCustomerId, f"{settings.consoleOrigin}/console/subscription"))

    @router.post("/billing/stripeWebhook")
    async def stripe_webhook(request: Request, background: BackgroundTasks):
        if not settings.stripeWebhookSecret:
            raise ApiError("providerUnavailable")
        event = verify_webhook(settings.stripeWebhookSecret, await request.body(), request.headers.get("stripe-signature"))
        if not event:
            raise ApiError("unauthenticated", "the stripe signature does not verify")
        change = record_event(engine, event)
        if change is not None:
            teamId, running = change
            background.add_task(set_hosted_running, engine, settings, teamId, running)
        return {"received": True}

    return router


def record_event(engine: Engine, event: dict) -> tuple[UUID, bool] | None:
    now = datetime.now(timezone.utc)
    obj = (event.get("data") or {}).get("object") or {}
    with Session(engine) as db:
        if db.get(StripeEvent, event["id"]):
            return None
        db.add(StripeEvent(id=event["id"], type=event.get("type", "")))
        kind = event.get("type")
        if kind == "checkout.session.completed":
            teamId = obj.get("client_reference_id") or (obj.get("metadata") or {}).get("teamId")
            if not teamId:
                db.commit()
                return None
            team = parse_id(teamId)
            subscription = db.get(TeamSubscription, team) or TeamSubscription(teamId=team)
            was = subscription.status
            subscription.plan = (obj.get("metadata") or {}).get("plan") or subscription.plan
            subscription.stripeCustomerId = obj.get("customer") or subscription.stripeCustomerId
            subscription.stripeSubscriptionId = obj.get("subscription") or subscription.stripeSubscriptionId
            subscription.status = SubscriptionStatus.active
            subscription.updatedAt = now
            db.add(subscription)
            db.commit()
            return (team, True) if was in (SubscriptionStatus.pastDue, SubscriptionStatus.canceled) else None
        if kind in ("customer.subscription.updated", "customer.subscription.deleted"):
            subscription = db.exec(select(TeamSubscription).where(TeamSubscription.stripeSubscriptionId == obj.get("id"))).first()
            if not subscription:
                db.commit()
                return None
            was = subscription.status
            status = SubscriptionStatus.canceled if kind == "customer.subscription.deleted" else STRIPE_STATUS.get(obj.get("status", ""), was)
            subscription.status = status
            plan = (obj.get("metadata") or {}).get("plan")
            if plan_of(plan):
                subscription.plan = plan
            end = obj.get("current_period_end")
            if isinstance(end, int):
                subscription.currentPeriodEnd = datetime.fromtimestamp(end, timezone.utc)
            subscription.updatedAt = now
            db.add(subscription)
            db.commit()
            if status != SubscriptionStatus.active and was == SubscriptionStatus.active:
                return (subscription.teamId, False)
            if status == SubscriptionStatus.active and was != SubscriptionStatus.active:
                return (subscription.teamId, True)
            return None
        db.commit()
        return None
