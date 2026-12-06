import type { User } from "../../drizzle/schema";

const TRIAL_DAYS = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

export function hasAnalyticsAccess(user: Pick<User, "plan" | "trialEndsAt" | "createdAt" | "subscriptionEndsAt">, now = new Date()): boolean {
  if (user.plan !== "free") {
    return Boolean(user.subscriptionEndsAt && user.subscriptionEndsAt.getTime() > now.getTime());
  }

  const trialEndsAt = user.trialEndsAt ?? new Date(user.createdAt.getTime() + TRIAL_DAYS * DAY_MS);
  return trialEndsAt.getTime() > now.getTime();
}
