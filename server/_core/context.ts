import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { and, eq, or } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { ENV } from "./env";
import { COOKIE_NAME } from "@shared/const";

type StandaloneSession = {
  id?: number;
  openId?: string;
  email?: string;
  name?: string;
};

export async function getSessionUser(req: CreateExpressContextOptions["req"]) {
  const sessionToken = req.cookies?.[COOKIE_NAME];
  if (!sessionToken || !ENV.cookieSecret) return null;

  try {
    const decoded = jwt.verify(sessionToken, ENV.cookieSecret) as StandaloneSession;
    const identifiers = [
      typeof decoded.id === "number" ? eq(users.id, decoded.id) : undefined,
      decoded.openId ? eq(users.openId, decoded.openId) : undefined,
      decoded.email ? eq(users.email, decoded.email) : undefined,
    ].filter((condition): condition is NonNullable<typeof condition> => Boolean(condition));
    if (identifiers.length === 0) return null;

    const db = await getDb();
    if (!db) return null;
    const [user] = await db
      .select()
      .from(users)
      .where(identifiers.length === 1 ? identifiers[0] : or(...identifiers))
      .limit(1);
    return user ?? null;
  } catch {
    return null;
  }
}

export async function createContext({ req, res }: CreateExpressContextOptions) {
  return { req, res, user: await getSessionUser(req) };
}

export type TrpcContext = Awaited<ReturnType<typeof createContext>>;
