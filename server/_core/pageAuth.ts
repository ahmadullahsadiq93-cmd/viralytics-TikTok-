import type { Express } from "express";
import { sdk } from "./sdk";

const WORKSPACE_PATHS = [
  "/",
  "/overview",
  "/dashboard",
  "/analytics",
  "/videos",
  "/insights",
  "/best-time",
  "/creator",
  "/settings",
  "/pricing",
  "/admin",
];

async function hasValidSession(req: Parameters<typeof sdk.authenticateRequest>[0]) {
  try {
    await sdk.authenticateRequest(req);
    return true;
  } catch {
    return false;
  }
}

/**
 * Server-side gate for every workspace document route. Client-side hiding is
 * only a second layer; the server never serves workspace HTML to an anonymous
 * or invalid-session request.
 */
export function registerProtectedPageRoutes(app: Express) {
  app.get("/login", async (req, res, next) => {
    if (await hasValidSession(req)) {
      res.redirect(302, "/");
      return;
    }
    next();
  });

  app.get(WORKSPACE_PATHS, async (req, res, next) => {
    if (await hasValidSession(req)) {
      next();
      return;
    }
    res.redirect(302, "/login");
  });
}
