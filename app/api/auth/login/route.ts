import { NextResponse } from "next/server";
import {
  createDemoSessionToken,
  credentialsMatch,
  DEMO_SESSION_COOKIE,
  getDemoAuthConfig,
  getDemoSessionCookieMaxAge,
  normalizeRedirectTarget,
} from "@/lib/demoAuth";

export async function POST(request: Request) {
  const formData = await request.formData();
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = normalizeRedirectTarget(String(formData.get("next") ?? "/"));
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", next);

  if (!credentialsMatch(email, password)) {
    loginUrl.searchParams.set("error", "invalid_credentials");
    return NextResponse.redirect(loginUrl, { status: 303 });
  }

  const config = getDemoAuthConfig();
  const token = await createDemoSessionToken({
    email: config.email,
    name: config.name,
  });

  const response = NextResponse.redirect(new URL(next, request.url), { status: 303 });
  response.cookies.set({
    name: DEMO_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: getDemoSessionCookieMaxAge(),
  });

  return response;
}
