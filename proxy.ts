import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const SIGN_IN_PATH = "/sign-in";
const SIGN_UP_PATH = "/sign-up";
const PUBLIC_PATHS = new Set(["/", SIGN_IN_PATH, SIGN_UP_PATH]);

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  if (pathname.startsWith("/api/auth")) return NextResponse.next();

  if (!PUBLIC_PATHS.has(pathname) && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
