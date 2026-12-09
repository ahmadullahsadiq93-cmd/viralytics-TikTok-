import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Express, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { tiktokConnections } from "../../drizzle/schema";
import { ENV } from "./env";
import { getSessionUser } from "./context";
export const TIKTOK_STATE_COOKIE = "viralytics_tiktok_oauth_state";
const TIKTOK_AUTHORIZE_URL = "https://www.tiktok.com/v2/auth/authorize/";
const TIKTOK_TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const TIKTOK_REVOKE_URL = "https://open.tiktokapis.com/v2/oauth/revoke/";
const TIKTOK_API_URL = "https://open.tiktokapis.com/v2";
const TIKTOK_SCOPES = ["user.info.basic", "user.info.profile", "user.info.stats", "video.list"] as const;
const ACCESS_TOKEN_REFRESH_WINDOW_MS = 5 * 60 * 1000;

type TokenResponse = {
  access_token: string;
  expires_in: number;
  open_id: string;
  refresh_expires_in: number;
  refresh_token: string;
  scope: string;
};

type UserInfoResponse = {
  data?: { user?: {
    open_id?: string;
    union_id?: string;
    avatar_url?: string;
    display_name?: string;
    bio_description?: string;
    profile_deep_link?: string;
    is_verified?: boolean;
    follower_count?: number;
    following_count?: number;
    likes_count?: number;
    video_count?: number;
  } };
  error?: { code?: string; message?: string; log_id?: string };
};

type VideoListResponse = {
  data?: { videos?: Array<Record<string, unknown>>; cursor?: number; has_more?: boolean };
  error?: { code?: string; message?: string; log_id?: string };
};

function requireTikTokConfig() {
  if (!ENV.tiktokClientKey || !ENV.tiktokClientSecret || !ENV.tiktokRedirectUri) {
    throw new Error("TikTok integration is not configured. Set TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, and TIKTOK_REDIRECT_URI.");
  }
}

function encryptionKey() {
  if (!ENV.cookieSecret) throw new Error("MANUS_JWT_SECRET is required to encrypt TikTok tokens.");
  return createHash("sha256").update(ENV.cookieSecret).digest();
}

function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(part => part.toString("base64url")).join(".");
}

function decrypt(value: string) {
  const [ivEncoded, tagEncoded, ciphertextEncoded] = value.split(".");
  if (!ivEncoded || !tagEncoded || !ciphertextEncoded) throw new Error("Invalid encrypted TikTok token.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivEncoded, "base64url"));
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextEncoded, "base64url")), decipher.final()]).toString("utf8");
}

// 🚨 دلته مو sameSite: "none" کړی ترڅو د TikTok څخه راتلونکي کوکیز ونه بلاک شي
function stateCookieOptions() {
  return { httpOnly: true, secure: true, sameSite: "none" as const, path: "/", maxAge: 10 * 60 * 1000 };
}

function queryParam(req: Request, key: string) {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

async function postToken(params: URLSearchParams): Promise<TokenResponse> {
  const response = await fetch(TIKTOK_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  });
  const body = await response.json() as Partial<TokenResponse> & { error?: string; error_description?: string };
  if (!response.ok || !body.access_token || !body.refresh_token || !body.open_id) {
    throw new Error(`TikTok token request failed: ${body.error_description || body.error || response.statusText}`);
  }
  return body as TokenResponse;
}

async function exchangeCode(code: string) {
  requireTikTokConfig();
  return postToken(new URLSearchParams({
    client_key: ENV.tiktokClientKey,
    client_secret: ENV.tiktokClientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: ENV.tiktokRedirectUri,
  }));
}

async function refreshToken(refreshTokenValue: string) {
  requireTikTokConfig();
  return postToken(new URLSearchParams({
    client_key: ENV.tiktokClientKey,
    client_secret: ENV.tiktokClientSecret,
    grant_type: "refresh_token",
    refresh_token: refreshTokenValue,
  }));
}

async function revokeToken(accessToken: string) {
  requireTikTokConfig();
  const response = await fetch(TIKTOK_REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: ENV.tiktokClientKey,
      client_secret: ENV.tiktokClientSecret,
      token: accessToken,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`TikTok revoke request failed: ${body || response.statusText}`);
  }
}

async function callTikTok<T>(accessToken: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`${TIKTOK_API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers || {}) },
  });
  const body = await response.json() as T & { error?: { code?: string; message?: string } };
  if (!response.ok || body.error && body.error.code && body.error.code !== "ok") {
    throw new Error(`TikTok API request failed: ${body.error?.message || response.statusText}`);
  }
  return body;
}

export async function getTikTokConnection(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured.");
  const [connection] = await db.select().from(tiktokConnections).where(eq(tiktokConnections.userId, userId)).limit(1);
  return connection;
}

async function persistTokens(userId: number, token: TokenResponse, profile?: { displayName?: string; avatarUrl?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured.");
  await db.insert(tiktokConnections).values({
    userId,
    tiktokOpenId: token.open_id,
    accessTokenEncrypted: encrypt(token.access_token),
    refreshTokenEncrypted: encrypt(token.refresh_token),
    scope: token.scope,
    accessTokenExpiresAt: new Date(Date.now() + token.expires_in * 1000),
    refreshTokenExpiresAt: new Date(Date.now() + token.refresh_expires_in * 1000),
    displayName: profile?.displayName,
    avatarUrl: profile?.avatarUrl,
  }).onDuplicateKeyUpdate({ set: {
    tiktokOpenId: token.open_id,
    accessTokenEncrypted: encrypt(token.access_token),
    refreshTokenEncrypted: encrypt(token.refresh_token),
    scope: token.scope,
    accessTokenExpiresAt: new Date(Date.now() + token.expires_in * 1000),
    refreshTokenExpiresAt: new Date(Date.now() + token.refresh_expires_in * 1000),
    displayName: profile?.displayName,
    avatarUrl: profile?.avatarUrl,
  } });
}

export async function getValidTikTokAccessToken(userId: number) {
  const connection = await getTikTokConnection(userId);
  if (!connection) throw new Error("TikTok account is not connected.");
  if (connection.accessTokenExpiresAt.getTime() > Date.now() + ACCESS_TOKEN_REFRESH_WINDOW_MS) {
    return { accessToken: decrypt(connection.accessTokenEncrypted), connection };
  }
  if (connection.refreshTokenExpiresAt.getTime() <= Date.now()) {
    throw new Error("TikTok authorization expired. Reconnect your TikTok account.");
  }
  const rotated = await refreshToken(decrypt(connection.refreshTokenEncrypted));
  await persistTokens(userId, rotated, { displayName: connection.displayName ?? undefined, avatarUrl: connection.avatarUrl ?? undefined });
  const refreshed = await getTikTokConnection(userId);
  if (!refreshed) throw new Error("TikTok connection was not saved.");
  return { accessToken: rotated.access_token, connection: refreshed };
}

export async function getTikTokProfile(userId: number) {
  const { accessToken } = await getValidTikTokAccessToken(userId);
  const body = await callTikTok<UserInfoResponse>(accessToken, "/user/info/?fields=open_id,union_id,avatar_url,display_name,bio_description,profile_deep_link,is_verified,follower_count,following_count,likes_count,video_count");
  return body.data?.user ?? null;
}

export async function getTikTokVideos(userId: number, cursor?: number, days = 7) {
  const { accessToken } = await getValidTikTokAccessToken(userId);
  const body = await callTikTok<VideoListResponse>(accessToken, "/video/list/?fields=id,title,video_description,duration,cover_image_url,share_url,embed_link,like_count,comment_count,share_count,view_count,create_time", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ max_count: 20, ...(cursor === undefined ? {} : { cursor }) }),
  });
  const cutoff = Math.floor((Date.now() - days * 24 * 60 * 60 * 1000) / 1000);
  const data = body.data ?? { videos: [], has_more: false, cursor: 0 };
  return { ...data, videos: (data.videos ?? []).filter(video => typeof video.create_time !== "number" || video.create_time >= cutoff) };
}

export async function disconnectTikTok(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured.");
  const connection = await getTikTokConnection(userId);
  if (connection) {
    try {
      await revokeToken(decrypt(connection.accessTokenEncrypted));
    } finally {
      // Remove local credentials even if TikTok has already expired the token.
      await db.delete(tiktokConnections).where(eq(tiktokConnections.userId, userId));
    }
  }
  return { success: true as const };
}

export function registerTikTokOAuthRoutes(app: Express) {
  app.get("/api/tiktok/oauth/start", async (req: Request, res: Response) => {
    try {
      const user = await getSessionUser(req);
      if (!user) {
        res.status(401).json({ error: "Please sign in before connecting TikTok." });
        return;
      }
      requireTikTokConfig();
      const state = randomBytes(32).toString("base64url");
      res.cookie(TIKTOK_STATE_COOKIE, state, stateCookieOptions());
      const url = new URL(TIKTOK_AUTHORIZE_URL);
      url.search = new URLSearchParams({
        client_key: ENV.tiktokClientKey,
        response_type: "code",
        scope: TIKTOK_SCOPES.join(","),
        redirect_uri: ENV.tiktokRedirectUri,
        state,
      }).toString();
      res.redirect(302, url.toString());
    } catch (error) {
      res.status(503).json({ error: error instanceof Error ? error.message : "TikTok integration is unavailable." });
    }
  });

  app.get("/api/tiktok/oauth/callback", async (req: Request, res: Response) => {
    const code = queryParam(req, "code");
    const state = queryParam(req, "state");
    
    // 🚨 دلته مو د regex پرځای req.cookies وکاراوه (ځکه چې cookie-parser مو نصب کړ)
    const expectedState = req.cookies?.[TIKTOK_STATE_COOKIE];
    
    res.clearCookie(TIKTOK_STATE_COOKIE, { ...stateCookieOptions(), maxAge: -1 });
    
    if (!code || !state || !expectedState) {
      res.status(400).json({ error: "TikTok OAuth code and state are required." });
      return;
    }
    const left = Buffer.from(state);
    const right = Buffer.from(expectedState);
    if (left.length !== right.length || !timingSafeEqual(left, right)) {
      res.status(403).json({ error: "Invalid TikTok OAuth state." });
      return;
    }
    try {
      const user = await getSessionUser(req);
      if (!user) throw new Error("Please sign in before completing TikTok authorization.");
      const token = await exchangeCode(code);
      if (!token.scope.split(",").includes("video.list")) throw new Error("TikTok did not grant the required video.list scope.");
      const profile = await callTikTok<UserInfoResponse>(token.access_token, "/user/info/?fields=open_id,display_name,avatar_url");
      const tiktokUser = profile.data?.user;
      if (!tiktokUser?.open_id || tiktokUser.open_id !== token.open_id) throw new Error("TikTok identity validation failed.");
      await persistTokens(user.id, token, { displayName: tiktokUser.display_name, avatarUrl: tiktokUser.avatar_url });
      res.redirect(302, "/settings?tiktok=connected");
    } catch (error) {
      console.error("[TikTok] OAuth callback failed", error instanceof Error ? error.message : "unknown error");
      res.status(502).json({ error: "TikTok authorization failed. Check the server configuration and granted app scopes." });
    }
  });
}
