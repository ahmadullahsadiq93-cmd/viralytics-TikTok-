import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { effectiveRole, isOwnerOpenId } from "./_core/owner";
import { hasAnalyticsAccess } from "./_core/subscription";
import type { TrpcContext } from "./_core/context";

const baseUser = (openId: string, role: "user" | "admin") => ({
  id: 1,
  openId,
  email: "owner@example.com",
  name: "Owner",
  loginMethod: "manus",
  role,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
});

function context(openId: string, role: "user" | "admin"): TrpcContext {
  return {
    user: baseUser(openId, role),
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("owner-only administrator policy", () => {
  it("grants admin only when the stable OpenID matches OWNER_OPEN_ID", () => {
    vi.stubEnv("OWNER_OPEN_ID", "owner-stable-id");
    expect(isOwnerOpenId("owner-stable-id")).toBe(true);
    expect(effectiveRole("owner-stable-id")).toBe("admin");
    expect(effectiveRole("another-user")).toBe("user");
  });

  it("fails closed when OWNER_OPEN_ID is missing", () => {
    vi.stubEnv("OWNER_OPEN_ID", "");
    expect(effectiveRole("owner-stable-id")).toBe("user");
  });

  it("denies a non-owner even if a stale database role says admin", async () => {
    vi.stubEnv("OWNER_OPEN_ID", "owner-stable-id");
    const caller = appRouter.createCaller(context("another-user", "admin"));
    await expect(caller.admin.summary()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows the authenticated owner identity endpoint without revealing the configured ID", async () => {
    vi.stubEnv("OWNER_OPEN_ID", "owner-stable-id");
    const result = await appRouter.createCaller(context("owner-stable-id", "user")).auth.identity();
    expect(result).toEqual({ openId: "owner-stable-id", isOwner: true });
    expect(JSON.stringify(result)).not.toContain("OWNER_OPEN_ID");
  });

  it("allows analytics only during the exact 15-day trial or an unexpired paid subscription", () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    expect(hasAnalyticsAccess({ plan: "free", trialEndsAt: new Date("2026-01-16T00:00:00.000Z"), createdAt, subscriptionEndsAt: null }, new Date("2026-01-15T23:59:59.000Z"))).toBe(true);
    expect(hasAnalyticsAccess({ plan: "free", trialEndsAt: new Date("2026-01-16T00:00:00.000Z"), createdAt, subscriptionEndsAt: null }, new Date("2026-01-16T00:00:00.000Z"))).toBe(false);
    expect(hasAnalyticsAccess({ plan: "pro", trialEndsAt: null, createdAt, subscriptionEndsAt: new Date("2026-02-01T00:00:00.000Z") }, new Date("2026-02-01T00:00:00.000Z"))).toBe(false);
  });
});
