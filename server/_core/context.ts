import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { sdk } from "./sdk";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { ENV } from "./env";

export async function createContext({ req, res }: CreateExpressContextOptions) {
  let user = null;
  
  // ۱. لومړی د Manus سیسټم ته ګوري
  try {
    user = await sdk.authenticateRequest(req);
  } catch (e) {
    // که ونه موندل شي، خطا نه ورکوي
  }

  // ۲. که Manus ونه موند، د ګوګل کوکی (viralytics_session) ګوري
  if (!user) {
    const sessionToken = req.cookies?.["viralytics_session"];
    if (sessionToken) {
      try {
        const decoded = jwt.verify(sessionToken, ENV.cookieSecret) as any;
        const db = await getDb();
        if (db) {
          const [dbUser] = await db.select().from(users).where(eq(users.email, decoded.email)).limit(1);
          if (dbUser) {
            user = dbUser;
          }
        }
      } catch (e) {
        // که کوکی خراب وي
      }
    }
  }

  return { req, res, user };
}

export type TrpcContext = Awaited<ReturnType<typeof createContext>>;
