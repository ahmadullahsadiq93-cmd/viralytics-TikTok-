import { ENV } from "./env";

/**
 * The only administrator is this verified Google account. Google sets
 * email_verified === true before the callback stores the address, so matching
 * it here does not trust any browser-supplied value. OWNER_EMAIL may override
 * the address for a future account change without editing source code.
 */
export const DEFAULT_OWNER_GOOGLE_EMAIL = "ahmadullahsadiq93@gmail.com";

export function ownerGoogleEmail(): string {
  return (ENV.ownerEmail.trim() || DEFAULT_OWNER_GOOGLE_EMAIL).toLowerCase();
}

export type OwnerIdentity = {
  openId?: string | null;
  email?: string | null;
  loginMethod?: string | null;
};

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

/**
 * The verified Google account is the sole administrator. A mutable database
 * role, an OpenID environment variable, or client state never grants access.
 */
export function isOwnerUser(identity: OwnerIdentity): boolean {
  return isOwnerGoogleAccount(identity);
}

export function effectiveRoleForUser(identity: OwnerIdentity): "admin" | "user" {
  return isOwnerUser(identity) ? "admin" : "user";
}
