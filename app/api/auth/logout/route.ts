import { NextResponse } from "next/server";
import { DEMO_SESSION_COOKIE } from "@/lib/demoAuth";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/login?logged_out=1", request.url), {
    status: 303,
  });
  response.cookies.set({
    name: DEMO_SESSION_COOKIE,
    value: "",
    path: "/",
    maxAge: 0,
  });
  return response;
}
