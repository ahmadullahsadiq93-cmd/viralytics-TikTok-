import { ENV } from "./env";

/**
 * The owner identity is intentionally read only on the server. An empty
 * OWNER_OPEN_ID disables privileged access rather than granting it to anyone.
 */
export function isOwnerOpenId(openId: string | null | undefined): boolean {
  return Boolean(ENV.ownerOpenId && openId && openId === ENV.ownerOpenId);
}

export function effectiveRole(openId: string): "admin" | "user" {
  return isOwnerOpenId(openId) ? "admin" : "user";
}
