import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function expiredContext(): TrpcContext {
  const now = new Date();
  return {
    user: {
      id: 7,
      openId: "expired-user",
      name: "Expired User",
      email: "expired@example.com",
      loginMethod: "manus",
      role: "user",
      plan: "free",
      planStatus: "active",
      trialStartedAt: new Date(now.getTime() - 16 * 24 * 60 * 60 * 1000),
      trialEndsAt: new Date(now.getTime() - 60 * 1000),
      subscriptionEndsAt: null,
      createdAt: new Date(now.getTime() - 16 * 24 * 60 * 60 * 1000),
      updatedAt: now,
      lastSignedIn: now,
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("analytics server entitlement boundary", () => {
  it("rejects direct analytics API access after a free trial expires", async () => {
    const caller = appRouter.createCaller(expiredContext());
    await expect(caller.analytics.videos({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
