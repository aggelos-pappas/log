import hashlib
import hmac
import json
import time
from dataclasses import dataclass

import httpx
from controlService.errors import ApiError

STRIPE_API = "https://api.stripe.com/v1"


@dataclass(frozen=True)
class Plan:
    id: str
    name: str
    monthlyUsd: int
    accounts: int


PLANS = (
    Plan("solo", "Solo", 49, 3),
    Plan("pro", "Pro", 99, 10),
    Plan("agency", "Agency", 299, 30),
)


def plan_of(planId: str | None) -> Plan | None:
    return next((plan for plan in PLANS if plan.id == planId), None)


class StripeError(ApiError):
    def __init__(self, detail: str):
        super().__init__("providerUnavailable", "Payments could not be reached just now. Try again in a moment.")
        self.detail = detail

    def __str__(self) -> str:
        return self.detail


class Stripe:
    def __init__(self, key: str, client: httpx.Client | None = None):
        self.key = key
        self.client = client or httpx.Client(timeout=30)

    def _call(self, method: str, path: str, fields: dict | None = None) -> dict:
        data = {key: str(value) for key, value in (fields or {}).items() if value is not None}
        answer = self.client.request(method, f"{STRIPE_API}/{path}", params=data if method == "GET" else None, data=data if method == "POST" else None, headers={"Authorization": f"Bearer {self.key}"})
        body = answer.json()
        if answer.status_code >= 400:
            raise StripeError(f"stripe {path}: {body.get('error', {}).get('message', answer.status_code)}")
        return body

    def price_for(self, plan: Plan) -> str:
        lookup = f"log_hosted_{plan.id}_monthly_usd"
        found = self._call("GET", "prices", {"lookup_keys[0]": lookup, "active": "true", "limit": 1})
        if found.get("data"):
            return found["data"][0]["id"]
        product = self._call("POST", "products", {"name": f"log hosted {plan.name}", "metadata[plan]": plan.id})
        price = self._call("POST", "prices", {"product": product["id"], "currency": "usd", "unit_amount": plan.monthlyUsd * 100, "recurring[interval]": "month", "lookup_key": lookup, "metadata[plan]": plan.id})
        return price["id"]

    def checkout_url(self, plan: Plan, teamId: str, email: str, customer: str | None, returnUrl: str) -> str:
        session = self._call("POST", "checkout/sessions", {
            "mode": "subscription",
            "line_items[0][price]": self.price_for(plan),
            "line_items[0][quantity]": 1,
            "client_reference_id": teamId,
            "customer": customer,
            "customer_email": None if customer else email,
            "metadata[teamId]": teamId,
            "metadata[plan]": plan.id,
            "subscription_data[metadata][teamId]": teamId,
            "subscription_data[metadata][plan]": plan.id,
            "allow_promotion_codes": "true",
            "success_url": f"{returnUrl}?checkout=done&session={{CHECKOUT_SESSION_ID}}",
            "cancel_url": returnUrl,
        })
        return session["url"]

    def checkout_session(self, sessionId: str) -> dict:
        return self._call("GET", f"checkout/sessions/{sessionId}", {})

    def portal_url(self, customer: str, returnUrl: str) -> str:
        return self._call("POST", "billing_portal/sessions", {"customer": customer, "return_url": returnUrl})["url"]


def verify_webhook(secret: str, payload: bytes, header: str | None, now: int | None = None, tolerance: int = 300) -> dict | None:
    if not header:
        return None
    parts = [part.strip().split("=", 1) for part in header.split(",") if "=" in part]
    timestamp = next((value for key, value in parts if key == "t"), "")
    signatures = [value for key, value in parts if key == "v1"]
    if not timestamp.isdigit() or not signatures or abs((now or int(time.time())) - int(timestamp)) > tolerance:
        return None
    expected = hmac.new(secret.encode(), f"{timestamp}.".encode() + payload, hashlib.sha256).hexdigest()
    if not any(hmac.compare_digest(expected, signature) for signature in signatures):
        return None
    return json.loads(payload)
