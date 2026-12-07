import type { CookieOptions, Request } from "express";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  return { 
    httpOnly: false, 
    path: "/", 
    sameSite: "none", 
    secure: true
    // domain یې پاک کړه، ځکه چې دا د Railway لپاره ستونزه جوړوي
  };
}
