import type { CookieOptions, Request } from "express";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  return { 
    httpOnly: false, // د Railway لپاره دا باید false وي
    path: "/", 
    sameSite: "none", 
    secure: true,
    domain: ".up.railway.app" // دا باید اضافه شي
  };
}
