export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// All unauthenticated visitors use the server-side Google OAuth flow.
export const startLogin = () => {
  window.location.assign("/api/auth/google");
};
