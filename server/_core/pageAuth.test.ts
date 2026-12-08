import express from "express";
import { once } from "node:events";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerProtectedPageRoutes } from "./pageAuth";
import { sdk, type AuthenticatedUser } from "./sdk";

let server: Server;
let baseUrl: string;

beforeEach(async () => {
  const app = express();
  vi.spyOn(sdk, "authenticateRequest").mockRejectedValue(new Error("Invalid session"));
  registerProtectedPageRoutes(app);
  app.get("*", (_req, res) => res.status(200).send("workspace document"));
  server = app.listen(0);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind a TCP port");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  if (server?.listening) await new Promise<void>(resolve => server.close(() => resolve()));
});

describe("protected workspace page routes", () => {
  it.each(["/", "/overview", "/dashboard", "/analytics", "/videos", "/insights", "/best-time", "/creator"]) (
    "redirects anonymous requests to %s to the clean login page",
    async path => {
      const response = await fetch(`${baseUrl}${path}`, { redirect: "manual" });
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/login");
      expect(await response.text()).not.toContain("workspace document");
    }
  );

  it("keeps the login route accessible without a session", async () => {
    const response = await fetch(`${baseUrl}/login`, { redirect: "manual" });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("workspace document");
  });

  it("allows a valid server session to reach workspace documents", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue({} as AuthenticatedUser);
    const response = await fetch(`${baseUrl}/videos`, { redirect: "manual" });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("workspace document");
  });

  it("redirects an authenticated visitor from login to their workspace", async () => {
    vi.mocked(sdk.authenticateRequest).mockResolvedValue({} as AuthenticatedUser);
    const response = await fetch(`${baseUrl}/login`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/");
  });

  it("redirects an anonymous admin-page request to the login page", async () => {
    const response = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/login");
  });

  it("redirects a signed-in regular user away from the admin page", async () => {
    vi.stubEnv("OWNER_EMAIL", "ahmadullahsadiq93@gmail.com");
    vi.mocked(sdk.authenticateRequest).mockResolvedValue({
      openId: "google:regular",
      email: "regular@example.com",
      loginMethod: "google",
      role: "user",
    } as AuthenticatedUser);
    const response = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/");
    expect(await response.text()).not.toContain("workspace document");
  });

  it("allows the verified owner to load the admin page", async () => {
    vi.stubEnv("OWNER_EMAIL", "ahmadullahsadiq93@gmail.com");
    vi.mocked(sdk.authenticateRequest).mockResolvedValue({
      openId: "google:owner",
      email: "ahmadullahsadiq93@gmail.com",
      loginMethod: "google",
      role: "admin",
    } as AuthenticatedUser);
    const response = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("workspace document");
  });
});
