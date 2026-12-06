import { boolean, decimal, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  plan: mysqlEnum("plan", ["free", "pro", "business"]).default("free").notNull(),
  planStatus: mysqlEnum("planStatus", ["active", "pending"]).default("active").notNull(),
  trialStartedAt: timestamp("trialStartedAt").defaultNow().notNull(),
  trialEndsAt: timestamp("trialEndsAt"),
  subscriptionEndsAt: timestamp("subscriptionEndsAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const paymentMethods = mysqlTable("payment_methods", {
  id: int("id").autoincrement().primaryKey(),
  type: mysqlEnum("type", ["crypto", "paypal", "visa"]).notNull().unique(),
  enabled: boolean("enabled").default(false).notNull(),
  instructions: text("instructions"),
  paypalEmail: varchar("paypalEmail", { length: 320 }),
  visaPaymentUrl: varchar("visaPaymentUrl", { length: 1024 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const cryptoWallets = mysqlTable("crypto_wallets", {
  id: int("id").autoincrement().primaryKey(),
  asset: varchar("asset", { length: 32 }).notNull(),
  network: varchar("network", { length: 64 }).notNull(),
  address: varchar("address", { length: 256 }).notNull(),
  instructions: text("instructions"),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const subscriptionPlans = mysqlTable("subscription_plans", {
  id: int("id").autoincrement().primaryKey(),
  plan: mysqlEnum("plan", ["pro", "business"]).notNull().unique(),
  priceUsd: decimal("priceUsd", { precision: 10, scale: 2 }).notNull(),
  durationDays: int("durationDays").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const paymentRequests = mysqlTable("payment_requests", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  plan: mysqlEnum("plan", ["pro", "business"]).notNull(),
  amountUsd: decimal("amountUsd", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["crypto", "paypal", "visa"]).notNull(),
  walletId: int("walletId"),
  transactionReference: varchar("transactionReference", { length: 256 }).notNull(),
  receiptKey: varchar("receiptKey", { length: 512 }),
  receiptName: varchar("receiptName", { length: 255 }),
  receiptMimeType: varchar("receiptMimeType", { length: 100 }),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  adminNote: text("adminNote"),
  reviewedBy: int("reviewedBy"),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const tiktokConnections = mysqlTable("tiktok_connections", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  tiktokOpenId: varchar("tiktokOpenId", { length: 128 }).notNull(),
  accessTokenEncrypted: text("accessTokenEncrypted").notNull(),
  refreshTokenEncrypted: text("refreshTokenEncrypted").notNull(),
  scope: varchar("scope", { length: 1000 }).notNull(),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt").notNull(),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt").notNull(),
  displayName: varchar("displayName", { length: 255 }),
  avatarUrl: varchar("avatarUrl", { length: 1024 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type PaymentMethod = typeof paymentMethods.$inferSelect;
export type CryptoWallet = typeof cryptoWallets.$inferSelect;
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type PaymentRequest = typeof paymentRequests.$inferSelect;
export type TikTokConnection = typeof tiktokConnections.$inferSelect;
