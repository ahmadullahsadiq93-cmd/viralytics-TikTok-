import type { Express } from "express";
import type { Request } from "express";
import { getSessionUser } from "./context";
import { isOwnerUser } from "./owner";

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
];

async function authenticatedUser(req: Request) {
  return getSessionUser(req);
}

async function hasValidSession(req: Request) {
  return Boolean(await authenticatedUser(req));
}

/**
 * Server-side gate for every workspace document route. Client-side hiding is
 * only a second layer; the server never serves workspace HTML to an anonymous
 * or invalid-session request. The admin document route additionally requires
 * the verified owner identity, so a regular signed-in user never receives the
 * admin page shell.
 */
export function registerProtectedPageRoutes(app: Express) {
  app.get("/login", async (req, res, next) => {
    if (await hasValidSession(req)) {
      res.redirect(302, "/");
      return;
    }
    next();
  });

  app.get(["/admin", "/admin/*"], async (req, res, next) => {
    const user = await authenticatedUser(req);
    if (!user) {
      res.redirect(302, "/login");
      return;
    }
    if (!isOwnerUser(user)) {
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
