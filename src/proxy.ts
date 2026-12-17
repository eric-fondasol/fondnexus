import { NextResponse } from "next/server";
import { auth } from "@/auth";

// Toutes les pages exigent une connexion, sauf /login et les routes Auth.js.
export const proxy = auth((req) => {
  if (!req.auth) {
    const url = new URL("/login", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
});

export const config = {
  matcher: ["/((?!login|deconnecte|api/auth|api/sign-out|_next/static|_next/image|favicon.ico).*)"],
};
