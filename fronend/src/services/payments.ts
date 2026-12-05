/**
 * Payments Service Abstraction (Explicitly Simulated Demo)
 * Implements registration (20 ETB), monthly (10 ETB), quarterly (30 ETB),
 * grace period / eligibility rules, and the 100 ETB worker reservation rule.
 */
import type { PlanType, Subscription } from "../types";
import { PRICES, REGISTRATION_FEE, WORKER_RESERVATION_ETB } from "../constants";

export interface EligibilitySummary {
  isPriorityEligible: boolean;
  inGracePeriod: boolean;
  statusLabel: string;
  reservationAmountEtb: number;
  sosAlwaysFreeNotice: string;
}

export function evaluateEligibility(subscription: Subscription, registered: boolean): EligibilitySummary {
  const hasPaidPlan = subscription.plan === "monthly" || subscription.plan === "quarterly";
  const inGracePeriod = !hasPaidPlan && registered;

  return {
    isPriorityEligible: hasPaidPlan,
    inGracePeriod,
    statusLabel: hasPaidPlan
      ? `Active (${PRICES[subscription.plan].label}) — 100 ETB worker assistance reserve included`
      : inGracePeriod
      ? "Free Tier (7-day demo grace period) — SOS remains 100% free"
      : "Free Tier — SOS, Support Hub, and Learn are always 100% free",
    reservationAmountEtb: hasPaidPlan ? WORKER_RESERVATION_ETB : 0,
    sosAlwaysFreeNotice:
      "SOS, emergency calls (991), Support Hub, and Learn are ALWAYS free and never blocked by registration or subscription.",
  };
}

export function getPlanDetails(plan: PlanType) {
  return {
    ...PRICES[plan],
    registrationFeeEtb: REGISTRATION_FEE,
    workerReservationEtb: WORKER_RESERVATION_ETB,
    isSimulated: true,
  };
}
