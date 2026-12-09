import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Express, Request, Response } from "express";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getDb, upsertUser } from "../db";
import { getUserByOpenId } from "../db";
import { getSessionCookieOptions } from "./cookies";
import jwt from "jsonwebtoken";
import { ENV } from "./env";

const STATE_COOKIE = "viralytics_google_oauth_state";
const STATE_TTL_SECONDS = 10 * 60;
const DEFAULT_REDIRECT_URI = "https://viralytics-tiktok-production.up.railway.app/api/auth/google/callback";

function redirectUri() {
  return process.env.GOOGLE_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI;
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function stateCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/api/auth/google",
    maxAge: STATE_TTL_SECONDS * 1000,
  };
}

export function registerGoogleAuthRoutes(app: Express) {
  app.get("/api/auth/google", (_req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId || !process.env.GOOGLE_CLIENT_SECRET?.trim()) {
      res.status(503).send("Google sign-in is not configured. Please contact the site administrator.");
      return;
    }

    const state = randomBytes(32).toString("hex");
    res.cookie(STATE_COOKIE, state, stateCookieOptions());
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri(),
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    }).toString();
    res.redirect(302, url.toString());
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const savedState = req.cookies?.[STATE_COOKIE] as string | undefined;
    res.clearCookie(STATE_COOKIE, { ...stateCookieOptions(), maxAge: undefined });

    if (!code || !state || !savedState || !safeEqual(state, savedState)) {
      res.status(400).send("Google sign-in could not be verified. Please try again.");
      return;
    }

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      res.status(503).send("Google sign-in is not configured. Please contact the site administrator.");
      return;
    }

    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri(),
          grant_type: "authorization_code",
        }),
      });
      if (!tokenResponse.ok) throw new Error(`Google token exchange failed (${tokenResponse.status})`);
      const tokenData = (await tokenResponse.json()) as { access_token?: string };
      if (!tokenData.access_token) throw new Error("Google did not return an access token");

      const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (!profileResponse.ok) throw new Error(`Google identity check failed (${profileResponse.status})`);
      const profile = (await profileResponse.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      if (!profile.sub || !profile.email || profile.email_verified !== true) {
        throw new Error("Google did not return a verified account identity");
      }
      if (!(await getDb())) throw new Error("Database is not available");

      const openId = `google:${profile.sub}`;
      const displayName = profile.name || profile.email;
      await upsertUser({
        openId,
        name: displayName,
        email: profile.email,
        loginMethod: "google",
        lastSignedIn: new Date(),
      });
      const user = await getUserByOpenId(openId);
      if (!user) throw new Error("Google user was not found after provisioning");
      if (!ENV.cookieSecret) throw new Error("MANUS_JWT_SECRET is not configured");
      const sessionToken = jwt.sign(
        { id: user.id, openId: user.openId, email: user.email, name: user.name },
        ENV.cookieSecret,
        { expiresIn: Math.floor(ONE_YEAR_MS / 1000) },
      );

      res.cookie(COOKIE_NAME, sessionToken, {
        ...getSessionCookieOptions(req),
        maxAge: ONE_YEAR_MS,
      });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[Google Auth] Callback failed:", error instanceof Error ? error.message : "unknown error");
      res.redirect(302, "/login?error=google_login_failed");
    }
  });
}
