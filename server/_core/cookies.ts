import type { CookieOptions, Request } from "express";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  // د Railway لپاره د کوکیز تنظیمات
  return { 
    httpOnly: false, // د Railway لپاره اړین دی
    path: "/", 
    sameSite: "none", 
    secure: true,
    domain: ".up.railway.app" // دا باید اضافه شي
  };
}
