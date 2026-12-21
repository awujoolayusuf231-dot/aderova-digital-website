import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  if (error || !claims || !["owner", "admin"].includes(String(metadata?.role || ""))) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  if (!clientId) return NextResponse.redirect(new URL("/admin/settings?calendar=not_configured", request.url));
  const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI
    || new URL("/api/integrations/google-calendar/callback", request.url).toString();
  const state = randomBytes(32).toString("base64url");
  const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorizationUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email https://www.googleapis.com/auth/calendar.events",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state
  }).toString();

  const response = NextResponse.redirect(authorizationUrl);
  response.cookies.set("aderova_google_calendar_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/google-calendar",
    maxAge: 600
  });
  return response;
}
