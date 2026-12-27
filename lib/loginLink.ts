/** The page a sign-in link opens. The link is used up by pressing the button, not by opening it, because mail programs open links by themselves to check them. */
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { useOnce as firstUse } from "@/lib/authMarks";

// Behind Hostinger's proxy request.url is an internal address, so redirects are built from the real one.
const SITE_URL = "https://theuniquechoice.com";

interface Door {
  home: string;
  cookie: string;
  secret: () => string | undefined;
  read: (token: string, secret: string | undefined) => string | null;
  session: (email: string, secret: string) => string;
}

export function loginDoor(door: Door) {
  const refuse = () => NextResponse.redirect(`${SITE_URL}${door.home}/login?link=old`, 303);
  return {
    async GET(request: NextRequest) {
      const token = request.nextUrl.searchParams.get("token") ?? "";
      if (!door.read(token, door.secret())) return refuse();
      // Letters, digits, "-", "_" and "." only: checked above by its signature.
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Sign in - The Unique Choice</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#edf0f4;color:#101826;font-family:system-ui,Arial,sans-serif}main{max-width:22rem;margin:1rem;padding:2rem;border-radius:1rem;background:#fff;text-align:center}h1{margin:0 0 .5rem;font-size:1.25rem}p{margin:0 0 1.5rem;color:#47536b;font-size:.95rem}button{width:100%;min-height:3rem;border:0;border-radius:.75rem;background:#0e1a2b;color:#fff;font:600 1rem system-ui,Arial,sans-serif;cursor:pointer}</style></head><body><main><h1>The Unique Choice</h1><p>Press the button to finish signing in.</p><form method="post"><input type="hidden" name="token" value="${token}"><button type="submit" autofocus>Sign in</button></form></main></body></html>`;
      return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "same-origin" } });
    },
    async POST(request: NextRequest) {
      const token = String((await request.formData().catch(() => null))?.get("token") ?? "");
      const secret = door.secret();
      const email = door.read(token, secret);
      if (!email || !secret || !(await firstUse(`link:${token}`, 3_600_000))) return refuse();
      const response = NextResponse.redirect(`${SITE_URL}${door.home}`, 303);
      response.cookies.set(door.cookie, door.session(email, secret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86_400 });
      return response;
    },
  };
}
