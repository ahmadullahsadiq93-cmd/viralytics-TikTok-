import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { isOwnerUser } from "./owner";
import { hasAnalyticsAccess } from "./subscription";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

// Every future analytics/data procedure must use this middleware rather than
// protectedProcedure directly. Entitlement is recalculated from server-side
// timestamps on every request; frontend gating is only presentation logic.
export const analyticsProcedure = protectedProcedure.use(
  t.middleware(async opts => {
    if (!opts.ctx.user || !hasAnalyticsAccess(opts.ctx.user)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Analytics access is unavailable until the trial or an approved subscription is active." });
    }
    return opts.next();
  }),
);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    // Check the verified authenticated identity directly. A mutable database
    // role, client state, or forged frontend request can never grant access.
    // The owner is the configured OpenID or the verified Google owner account.
    if (!ctx.user || !isOwnerUser(ctx.user)) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
