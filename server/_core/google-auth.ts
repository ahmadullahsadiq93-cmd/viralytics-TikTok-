import type { Express, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getDb } from "../db";
import { ENV } from "./env";

export function registerGoogleAuthRoutes(app: Express) {
  app.get("/api/auth/google", (req: Request, res: Response) => {
    const redirectUri = "https://viralytics-tiktok-production.up.railway.app/api/auth/google/callback";
    const rootUrl = "https://accounts.google.com/o/oauth2/v2/auth";
    const options = {
      redirect_uri: redirectUri,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      access_type: "offline",
      response_type: "code",
      prompt: "consent",
      scope: ["https://www.googleapis.com/auth/userinfo.profile", "https://www.googleapis.com/auth/userinfo.email"].join(" "),
    };
    const qs = new URLSearchParams(options);
    res.redirect(`${rootUrl}?${qs.toString()}`);
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    const code = req.query.code as string;
    try {
      const tokenUrl = "https://oauth2.googleapis.com/token";
      const values = {
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: "https://viralytics-tiktok-production.up.railway.app/api/auth/google/callback",
        grant_type: "authorization_code",
      };
      const response = await fetch(tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(values).toString(),
      });
      const data = await response.json();
      
      const userRes = await fetch("https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=" + data.access_token);
      const googleUser = await userRes.json();
      
      const token = jwt.sign({ email: googleUser.email, name: googleUser.name }, ENV.cookieSecret, { expiresIn: "7d" });
      res.cookie("viralytics_session", token, { httpOnly: true, secure: true, sameSite: "none", path: "/" });
      
      res.redirect("/");
    } catch (error) {
      console.error("Google Auth Error:", error);
      res.redirect("/?error=auth_failed");
    }
  });
}
