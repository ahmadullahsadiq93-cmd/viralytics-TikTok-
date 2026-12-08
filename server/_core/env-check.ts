const required = [
  "MANUS_JWT_SECRET",
  "MANUS_PROJECT_ID",
  "MANUS_OAUTH_API_URL",
] as const;

const optional = ["MANUS_API_URL", "MANUS_API_KEY"] as const;
const missing = required.filter(name => !process.env[name]?.trim());
if (!process.env.DATABASE_URL?.trim() && !process.env.MYSQL_URL?.trim()) {
  console.error("[env:check] Missing database variable: set DATABASE_URL or link Railway MYSQL_URL.");
  process.exit(1);
}
const tiktok = ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REDIRECT_URI"] as const;
const configuredTikTok = tiktok.filter(name => process.env[name]?.trim()).length;

for (const name of missing) {
  console.error(`[env:check] Missing required variable: ${name}`);
}
for (const name of optional) {
  if (!process.env[name]?.trim()) {
    console.warn(`[env:check] Optional/private-storage variable not configured: ${name}`);
  }
}
if (configuredTikTok > 0 && configuredTikTok < tiktok.length) {
  console.error(`[env:check] TikTok integration requires all of: ${tiktok.join(", ")}`);
  process.exit(1);
}

if (missing.length > 0) process.exit(1);
console.log("[env:check] Required production environment is configured.");
