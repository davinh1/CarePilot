import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  DEMO_SESSION_COOKIE,
  normalizeRedirectTarget,
  readDemoSessionToken,
} from "@/lib/demoAuth";

function isPublicPath(pathname: string) {
  return (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.match(/\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$/) !== null
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicPath(pathname)) {
    if (pathname.startsWith("/login")) {
      const session = await readDemoSessionToken(
        request.cookies.get(DEMO_SESSION_COOKIE)?.value,
      );
      if (session) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = normalizeRedirectTarget(
          request.nextUrl.searchParams.get("next"),
        );
        redirectUrl.search = "";
        return NextResponse.redirect(redirectUrl);
      }
    }

    return NextResponse.next();
  }

  const session = await readDemoSessionToken(
    request.cookies.get(DEMO_SESSION_COOKIE)?.value,
  );

  if (!session) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", normalizeRedirectTarget(`${pathname}${search}`));
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/:path*"],
};
