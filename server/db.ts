import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, users } from "../drizzle/schema";
import { effectiveRoleForUser } from './_core/owner';

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool when changing
// the file: it closes idle connections first, so a request after a quiet period
// does not pick up a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function databaseErrorDetails(error: unknown) {
  const value = (error ?? {}) as {
    message?: unknown;
    code?: unknown;
    errno?: unknown;
    sqlState?: unknown;
    cause?: {
      message?: unknown;
      code?: unknown;
      errno?: unknown;
      sqlState?: unknown;
    };
  };
  const cause = value.cause;
  return {
    message: typeof value.message === "string" ? value.message : "unknown",
    code: value.code ?? cause?.code,
    errno: value.errno ?? cause?.errno,
    sqlState: value.sqlState ?? cause?.sqlState,
    cause: cause?.message,
  };
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  // Retry a read once on another connection when its connection was lost.
  // Writes are not retried: a lost connection cannot tell whether they applied.
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

function databaseUrl() {
  // Railway's MySQL plugin exposes MYSQL_URL by default. Keep DATABASE_URL
  // as the preferred explicit application variable, but support the linked
  // Railway service without copying or exposing its secret value.
  return process.env.DATABASE_URL?.trim() || process.env.MYSQL_URL?.trim() || "";
}

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  const uri = databaseUrl();
  if (!_db && uri) {
    try {
      _db = createDb(uri);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  if (!_db && !uri) {
    console.error("[Database] No database URL configured; set DATABASE_URL or link Railway MYSQL_URL.");
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  try {
    const trialStartedAt = new Date();
    const trialEndsAt = new Date(trialStartedAt.getTime() + 15 * 24 * 60 * 60 * 1000);
    const values: InsertUser = {
      openId: user.openId,
      trialStartedAt,
      trialEndsAt,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    // Never trust a role supplied by a caller. When this upsert carries the
    // identity fields, derive the role from the server-only owner policy. A
    // lastSignedIn-only refresh leaves the stored role untouched so it cannot
    // demote the owner; authorization always recalculates the role anyway.
    if (user.email !== undefined || user.loginMethod !== undefined) {
      values.role = effectiveRoleForUser({
        openId: user.openId,
        email: user.email,
        loginMethod: user.loginMethod,
      });
      updateSet.role = values.role;
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", databaseErrorDetails(error));
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.
