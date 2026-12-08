import { ENV } from "./env";

/**
 * The owner Google account. This address is verified by Google during the
 * OAuth callback (email_verified === true) before it is stored, so matching it
 * here does not trust any browser-supplied value. OWNER_EMAIL may override the
 * default for a future account change without editing source code.
 */
export const DEFAULT_OWNER_GOOGLE_EMAIL = "ahmadullahsadiq93@gmail.com";

export function ownerGoogleEmail(): string {
  return (process.env.OWNER_EMAIL?.trim() || DEFAULT_OWNER_GOOGLE_EMAIL).toLowerCase();
}

export type OwnerIdentity = {
  openId?: string | null;
  email?: string | null;
  loginMethod?: string | null;
};

/**
 * The owner identity is intentionally read only on the server. An empty
 * OWNER_OPEN_ID disables the legacy OpenID path rather than granting it to
 * anyone.
 */
export function isOwnerOpenId(openId: string | null | undefined): boolean {
  return Boolean(ENV.ownerOpenId && openId && openId === ENV.ownerOpenId);
}

/**
 * Only a verified Google sign-in may use the email-based owner path. Another
 * provider that happens to store the same email string must not become an
 * administrator.
 */
export function isOwnerGoogleAccount(identity: OwnerIdentity): boolean {
  return Boolean(
    identity.loginMethod === "google" &&
      typeof identity.email === "string" &&
      identity.email.trim().toLowerCase() === ownerGoogleEmail()
  );
}

export function isOwnerUser(identity: OwnerIdentity): boolean {
  return isOwnerOpenId(identity.openId) || isOwnerGoogleAccount(identity);
}

/** Legacy helper retained for callers that only have an OpenID. */
export function effectiveRole(openId: string): "admin" | "user" {
  return isOwnerOpenId(openId) ? "admin" : "user";
}

export function effectiveRoleForUser(identity: OwnerIdentity): "admin" | "user" {
  return isOwnerUser(identity) ? "admin" : "user";
}
