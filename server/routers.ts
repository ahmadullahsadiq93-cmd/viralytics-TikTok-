import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, analyticsProcedure, adminProcedure } from "./_core/trpc";
import { isOwnerUser } from "./_core/owner";
import { hasAnalyticsAccess } from "./_core/subscription";
import { disconnectTikTok, getTikTokConnection, getTikTokProfile, getTikTokVideos } from "./_core/tiktok";
import { getDb } from "./db";
import { cryptoWallets, paymentMethods, paymentRequests, subscriptionPlans, tiktokConnections, users } from "../drizzle/schema";
import { and, count, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";
import { storageGetSignedUrl, storagePutPrivate } from "./storage";

const paymentMethodSchema = z.enum(["crypto", "paypal", "visa"]);
const paidPlanSchema = z.enum(["pro", "business"]);
const defaultPlans = [
  { id: 0, plan: "pro" as const, priceUsd: "9.99", durationDays: 30, enabled: true },
  { id: 0, plan: "business" as const, priceUsd: "19.99", durationDays: 30, enabled: true },
];

function requireDb(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Database is not configured." });
  return db;
}

function addDays(from: Date, days: number) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    // This reveals only the current authenticated user's own stable identity.
    // It never returns server-only owner configuration or another user's identity.
    identity: protectedProcedure.query(({ ctx }) => ({
      openId: ctx.user.openId,
      isOwner: isOwnerUser(ctx.user),
    })),
    logout: protectedProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  subscription: router({
    me: protectedProcedure.query(async ({ ctx }) => {
      const now = new Date();
      const planLimits = {
        free: { trackedVideos: 5, historyDays: 7 },
        pro: { trackedVideos: 50, historyDays: 90 },
        business: { trackedVideos: 200, historyDays: 365 },
      } as const;
      const plan = (ctx.user.plan ?? "free") as keyof typeof planLimits;
      const trialEndsAt = ctx.user.trialEndsAt ?? new Date(ctx.user.createdAt.getTime() + 15 * 24 * 60 * 60 * 1000);
      const paidActive = plan !== "free" && hasAnalyticsAccess(ctx.user, now);
      const trialExpired = plan === "free" && trialEndsAt.getTime() <= now.getTime();
      const millisecondsRemaining = Math.max(0, trialEndsAt.getTime() - now.getTime());
      return {
        plan,
        status: ctx.user.planStatus ?? "active",
        trialStartedAt: ctx.user.trialStartedAt,
        trialEndsAt,
        subscriptionEndsAt: ctx.user.subscriptionEndsAt,
        trialExpired,
        subscriptionExpired: plan !== "free" && !paidActive,
        trialDaysRemaining: trialExpired ? 0 : Math.ceil(millisecondsRemaining / (24 * 60 * 60 * 1000)),
        analyticsEnabled: hasAnalyticsAccess(ctx.user, now),
        limits: planLimits[plan],
      };
    }),
    requestUpgrade: protectedProcedure.mutation(async ({ ctx }) => {
      const db = requireDb(await getDb());
      await db.update(users).set({ planStatus: "pending" }).where(eq(users.id, ctx.user.id));
      return { success: true, status: "pending" as const };
    }),
  }),

  tiktok: router({
    status: protectedProcedure.query(async ({ ctx }) => ({ connected: Boolean(await getTikTokConnection(ctx.user.id)) })),
    disconnect: protectedProcedure.mutation(async ({ ctx }) => disconnectTikTok(ctx.user.id)),
  }),

  // These are real server-side Display API procedures. Do not downgrade them
  // to protectedProcedure: analyticsProcedure is the subscription boundary.
  analytics: router({
    profile: analyticsProcedure.query(async ({ ctx }) => {
      try {
        const profile = await getTikTokProfile(ctx.user.id);
        if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "TikTok profile is unavailable." });
        return profile;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({ code: "BAD_GATEWAY", message: error instanceof Error ? error.message : "TikTok profile request failed." });
      }
    }),
    videos: analyticsProcedure.input(z.object({ cursor: z.number().int().nonnegative().optional(), days: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(7) }).optional()).query(async ({ ctx, input }) => {
      try {
        return await getTikTokVideos(ctx.user.id, input?.cursor, input?.days ?? 7);
      } catch (error) {
        throw new TRPCError({ code: "BAD_GATEWAY", message: error instanceof Error ? error.message : "TikTok video request failed." });
      }
    }),
  }),

  payment: router({
    methods: publicProcedure.query(async () => {
      const db = await getDb();
      if (!db) return { methods: [], wallets: [], plans: defaultPlans };
      const [methods, wallets, plans] = await Promise.all([
        db.select().from(paymentMethods),
        db.select().from(cryptoWallets).where(eq(cryptoWallets.enabled, true)),
        db.select().from(subscriptionPlans).where(eq(subscriptionPlans.enabled, true)),
      ]);
      return { methods, wallets, plans: plans.length ? plans : defaultPlans };
    }),
    mine: protectedProcedure.query(async ({ ctx }) => {
      const db = requireDb(await getDb());
      return db.select().from(paymentRequests).where(eq(paymentRequests.userId, ctx.user.id)).orderBy(desc(paymentRequests.createdAt));
    }),
    submit: protectedProcedure.input(z.object({
      plan: paidPlanSchema,
      paymentMethod: paymentMethodSchema,
      amountUsd: z.number().positive().max(100000),
      walletId: z.number().int().positive().optional(),
      transactionReference: z.string().trim().min(3).max(256),
      receipt: z.object({
        name: z.string().trim().min(1).max(255),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
        base64: z.string().min(20),
      }).optional(),
    })).mutation(async ({ ctx, input }) => {
      const db = requireDb(await getDb());
      const [method] = await db.select().from(paymentMethods).where(eq(paymentMethods.type, input.paymentMethod)).limit(1);
      if (!method?.enabled) throw new TRPCError({ code: "BAD_REQUEST", message: "This payment method is not currently available." });
      const [plan] = await db.select().from(subscriptionPlans).where(and(eq(subscriptionPlans.plan, input.plan), eq(subscriptionPlans.enabled, true))).limit(1);
      if (!plan) throw new TRPCError({ code: "BAD_REQUEST", message: "This subscription plan is not available." });
      if (input.amountUsd < Number(plan.priceUsd)) throw new TRPCError({ code: "BAD_REQUEST", message: `The amount must be at least $${plan.priceUsd}.` });
      if (input.paymentMethod === "crypto") {
        if (!input.walletId) throw new TRPCError({ code: "BAD_REQUEST", message: "Choose the wallet used for the payment." });
        const [wallet] = await db.select().from(cryptoWallets).where(and(eq(cryptoWallets.id, input.walletId), eq(cryptoWallets.enabled, true))).limit(1);
        if (!wallet) throw new TRPCError({ code: "BAD_REQUEST", message: "The selected wallet is not available." });
      }
      let receiptKey: string | undefined;
      if (input.receipt) {
        const data = Buffer.from(input.receipt.base64, "base64");
        if (data.byteLength > 5 * 1024 * 1024) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Receipt must be 5 MB or smaller." });
        const uploaded = await storagePutPrivate(`payment-receipts/${ctx.user.id}/${input.receipt.name}`, data, input.receipt.mimeType);
        receiptKey = uploaded.key;
      }
      const [pending] = await db.select({ id: paymentRequests.id }).from(paymentRequests).where(and(eq(paymentRequests.userId, ctx.user.id), eq(paymentRequests.status, "pending"))).limit(1);
      if (pending) throw new TRPCError({ code: "CONFLICT", message: "You already have a payment request awaiting review." });
      await db.insert(paymentRequests).values({
        userId: ctx.user.id,
        plan: input.plan,
        amountUsd: input.amountUsd.toFixed(2),
        paymentMethod: input.paymentMethod,
        walletId: input.walletId,
        transactionReference: input.transactionReference,
        receiptKey,
        receiptName: input.receipt?.name,
        receiptMimeType: input.receipt?.mimeType,
      });
      return { success: true } as const;
    }),
  }),

  admin: router({
    summary: adminProcedure.query(async () => {
      const db = requireDb(await getDb());
      const [total] = await db.select({ value: count() }).from(users);
      const [pending] = await db.select({ value: count() }).from(paymentRequests).where(eq(paymentRequests.status, "pending"));
      let tiktokConnectionsTotal = 0;
      try {
        const [connected] = await db.select({ value: count() }).from(tiktokConnections);
        tiktokConnectionsTotal = connected?.value ?? 0;
      } catch {
        // Older deployments may not have applied the TikTok connection migration yet.
      }
      const recent = await db.select({ id: users.id, name: users.name, email: users.email, plan: users.plan, planStatus: users.planStatus, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(20);
      return { totalUsers: total.value, pendingRequests: pending.value, tiktokConnections: tiktokConnectionsTotal, recentUsers: recent };
    }),
    // Kept as a compatibility endpoint for older clients. The old flow could
    // grant Pro from a userId alone, bypassing payment review and plan duration.
    // It is intentionally disabled; all approvals must use reviewPayment.
    approveProRequest: adminProcedure.input(z.object({ userId: z.number().int().positive() })).mutation(async () => {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Legacy approvals are disabled. Review a pending payment request instead." });
    }),
    paymentConfig: adminProcedure.query(async () => {
      const db = requireDb(await getDb());
      const [methods, wallets, plans] = await Promise.all([db.select().from(paymentMethods), db.select().from(cryptoWallets).orderBy(desc(cryptoWallets.createdAt)), db.select().from(subscriptionPlans)]);
      return { methods, wallets, plans };
    }),
    updatePaymentMethod: adminProcedure.input(z.object({
      type: paymentMethodSchema,
      enabled: z.boolean(),
      instructions: z.string().max(2000).optional(),
      paypalEmail: z.string().email().max(320).optional().or(z.literal("")),
      visaPaymentUrl: z.string().url().max(1024).optional().or(z.literal("")),
    })).mutation(async ({ input }) => {
      const db = requireDb(await getDb());
      await db.insert(paymentMethods).values(input).onDuplicateKeyUpdate({ set: { enabled: input.enabled, instructions: input.instructions, paypalEmail: input.paypalEmail || null, visaPaymentUrl: input.visaPaymentUrl || null } });
      return { success: true } as const;
    }),
    addWallet: adminProcedure.input(z.object({ asset: z.string().trim().min(2).max(32), network: z.string().trim().min(2).max(64), address: z.string().trim().min(10).max(256), instructions: z.string().max(1000).optional(), enabled: z.boolean().default(true) })).mutation(async ({ input }) => {
      const db = requireDb(await getDb());
      await db.insert(cryptoWallets).values(input);
      return { success: true } as const;
    }),
    updateWallet: adminProcedure.input(z.object({ id: z.number().int().positive(), asset: z.string().trim().min(2).max(32), network: z.string().trim().min(2).max(64), address: z.string().trim().min(10).max(256), instructions: z.string().max(1000).optional(), enabled: z.boolean() })).mutation(async ({ input }) => {
      const db = requireDb(await getDb());
      await db.update(cryptoWallets).set({ asset: input.asset, network: input.network, address: input.address, instructions: input.instructions, enabled: input.enabled }).where(eq(cryptoWallets.id, input.id));
      return { success: true } as const;
    }),
    deleteWallet: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      const db = requireDb(await getDb());
      await db.delete(cryptoWallets).where(eq(cryptoWallets.id, input.id));
      return { success: true } as const;
    }),
    updatePlan: adminProcedure.input(z.object({ plan: paidPlanSchema, priceUsd: z.number().positive().max(100000), durationDays: z.number().int().positive().max(3650), enabled: z.boolean() })).mutation(async ({ input }) => {
      const db = requireDb(await getDb());
      await db.insert(subscriptionPlans).values({ plan: input.plan, priceUsd: input.priceUsd.toFixed(2), durationDays: input.durationDays, enabled: input.enabled }).onDuplicateKeyUpdate({ set: { priceUsd: input.priceUsd.toFixed(2), durationDays: input.durationDays, enabled: input.enabled } });
      return { success: true } as const;
    }),
    paymentRequests: adminProcedure.query(async () => {
      const db = requireDb(await getDb());
      const rows = await db.select({ request: paymentRequests, user: { id: users.id, name: users.name, email: users.email } }).from(paymentRequests).leftJoin(users, eq(paymentRequests.userId, users.id)).orderBy(desc(paymentRequests.createdAt));
      return Promise.all(rows.map(async row => ({ ...row.request, user: row.user, receiptUrl: row.request.receiptKey ? await storageGetSignedUrl(row.request.receiptKey, 300).catch(() => null) : null })));
    }),
    reviewPayment: adminProcedure.input(z.object({ requestId: z.number().int().positive(), status: z.enum(["approved", "rejected"]), adminNote: z.string().max(2000).optional() })).mutation(async ({ ctx, input }) => {
      const db = requireDb(await getDb());

      await db.transaction(async tx => {
        // Lock the request before checking its status. Concurrent admin clicks
        // therefore serialize and only the first one can approve it.
        const [request] = await tx.select().from(paymentRequests).where(eq(paymentRequests.id, input.requestId)).limit(1).for("update");
        if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Payment request not found." });
        if (request.status !== "pending") throw new TRPCError({ code: "CONFLICT", message: "This payment request has already been reviewed." });

        if (input.status === "approved") {
          const [plan] = await tx.select().from(subscriptionPlans).where(eq(subscriptionPlans.plan, request.plan)).limit(1).for("update");
          const [user] = await tx.select().from(users).where(eq(users.id, request.userId)).limit(1).for("update");
          if (!plan || !user) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The payment's plan or user no longer exists." });
          if (!Number.isInteger(plan.durationDays) || plan.durationDays <= 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The configured subscription duration is invalid." });

          const now = new Date();
          const start = user.subscriptionEndsAt && user.subscriptionEndsAt.getTime() > now.getTime() ? user.subscriptionEndsAt : now;
          await tx.update(users).set({ plan: request.plan, planStatus: "active", subscriptionEndsAt: addDays(start, plan.durationDays) }).where(eq(users.id, request.userId));
        }

        await tx.update(paymentRequests).set({ status: input.status, adminNote: input.adminNote, reviewedBy: ctx.user.id, reviewedAt: new Date() }).where(and(eq(paymentRequests.id, input.requestId), eq(paymentRequests.status, "pending")));
      });

      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;
