import type { CookieOptions, Request } from "express";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  return { 
    httpOnly: false, // د امنیت لپاره غوره ده true وي، خو د موبایل د براوزر لپاره false یې پرېږده
    path: "/", 
    sameSite: "none", 
    secure: true,
    maxAge: 24 * 60 * 60 * 1000 // کوکی د ۲۴ ساعتونو لپاره خوندي وي
  };
}
