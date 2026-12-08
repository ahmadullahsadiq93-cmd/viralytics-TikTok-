import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { effectiveRole, effectiveRoleForUser, isOwnerOpenId, isOwnerUser } from "./_core/owner";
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

  it("recognizes only the verified Google owner email as administrator", () => {
    vi.stubEnv("OWNER_OPEN_ID", "");
    vi.stubEnv("OWNER_EMAIL", "");
    expect(isOwnerUser({ openId: "google:1", email: "ahmadullahsadiq93@gmail.com", loginMethod: "google" })).toBe(true);
    expect(effectiveRoleForUser({ openId: "google:1", email: "AHMADULLAHSADIQ93@gmail.com", loginMethod: "google" })).toBe("admin");
    expect(isOwnerUser({ openId: "google:2", email: "someone@example.com", loginMethod: "google" })).toBe(false);
  });

  it("does not grant the owner email through a non-Google login method", () => {
    vi.stubEnv("OWNER_OPEN_ID", "");
    expect(isOwnerUser({ openId: "manus:1", email: "ahmadullahsadiq93@gmail.com", loginMethod: "manus" })).toBe(false);
  });

  it("denies a non-owner even if a stale database role says admin", async () => {
    vi.stubEnv("OWNER_OPEN_ID", "owner-stable-id");
    const caller = appRouter.createCaller(context("another-user", "admin"));
    await expect(caller.admin.summary()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows the verified Google owner through the admin middleware", async () => {
    vi.stubEnv("OWNER_OPEN_ID", "");
    vi.stubEnv("DATABASE_URL", "");
    const ownerContext = context("google:owner", "user");
    ownerContext.user = { ...ownerContext.user, email: "ahmadullahsadiq93@gmail.com", loginMethod: "google" };
    const caller = appRouter.createCaller(ownerContext);
    // Passing the middleware reaches the database check rather than FORBIDDEN.
    await expect(caller.admin.summary()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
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
