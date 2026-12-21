import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { encryptCalendarRefreshToken } from "@/lib/google-calendar";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const destination = new URL("/admin/settings", request.url);
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("aderova_google_calendar_oauth_state")?.value;
  const receivedState = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");

  const finish = (status: string) => {
    destination.searchParams.set("calendar", status);
    const response = NextResponse.redirect(destination);
    response.cookies.delete("aderova_google_calendar_oauth_state");
    return response;
  };

  if (!expectedState || !receivedState || expectedState !== receivedState) return finish("state_error");
  const sessionClient = await createSupabaseServerClient();
  const { data: sessionData, error: sessionError } = await sessionClient.auth.getClaims();
  const claims = sessionData?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  if (sessionError || !claims || !["owner", "admin"].includes(String(metadata?.role || ""))) return finish("unauthorized");
  if (providerError || !code) return finish("cancelled");

  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clientId || !clientSecret || !supabaseUrl || !serviceKey) return finish("not_configured");

  try {
    const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI
      || new URL("/api/integrations/google-calendar/callback", request.url).toString();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }),
      signal: AbortSignal.timeout(12_000)
    });
    const token = await tokenResponse.json() as { access_token?: string; refresh_token?: string; error?: string };
    if (!tokenResponse.ok || !token.access_token || !token.refresh_token) {
      console.error("Google Calendar OAuth token exchange failed:", token.error || tokenResponse.status);
      return finish("token_error");
    }

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(8_000)
    });
    const profile = await profileResponse.json() as { email?: string };
    if (!profileResponse.ok || !profile.email) return finish("profile_error");

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { error } = await admin.from("google_calendar_connections").upsert({
      id: 1,
      connected_email: profile.email,
      calendar_id: process.env.GOOGLE_CALENDAR_ID || "primary",
      refresh_token_encrypted: encryptCalendarRefreshToken(token.refresh_token),
      connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }, { onConflict: "id" });
    if (error) {
      console.error("Google Calendar connection save failed:", error.code || "UNKNOWN");
      return finish("save_error");
    }
    return finish("connected");
  } catch (error) {
    console.error("Google Calendar OAuth callback failed:", error instanceof Error ? error.name : "UNKNOWN");
    return finish("connection_error");
  }
}
