import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Calendar integration is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function getEncryptionKey() {
  const value = process.env.GOOGLE_CALENDAR_ENCRYPTION_KEY || "";
  const key = /^[a-f0-9]{64}$/i.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("GOOGLE_CALENDAR_ENCRYPTION_KEY must be a 32-byte base64 or 64-character hex value.");
  return key;
}

export function encryptCalendarRefreshToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

function decryptCalendarRefreshToken(value: string) {
  const [ivValue, tagValue, encryptedValue] = value.split(".");
  if (!ivValue || !tagValue || !encryptedValue) throw new Error("Stored Google Calendar credentials are invalid.");
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final()
  ]).toString("utf8");
}

export async function getCalendarConnection() {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("google_calendar_connections")
    .select("connected_email,calendar_id,connected_at")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("Google Calendar connection status is unavailable.");
  return data;
}

async function getGoogleAccessToken() {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google Calendar OAuth credentials are not configured.");
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("google_calendar_connections")
    .select("refresh_token_encrypted")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data?.refresh_token_encrypted) throw new Error("Google Calendar is not connected.");
  const refreshToken = decryptCalendarRefreshToken(data.refresh_token_encrypted);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    }),
    signal: AbortSignal.timeout(10_000)
  });
  const payload = await response.json() as { access_token?: string; error?: string };
  if (!response.ok || !payload.access_token) {
    console.error("Google Calendar token refresh failed:", payload.error || response.status);
    throw new Error("Google Calendar could not authorise the calendar sync.");
  }
  return payload.access_token;
}

export async function syncConfirmedAppointment(appointmentId: string) {
  const supabase = getAdminClient();
  const { data: appointment, error } = await supabase
    .from("appointments")
    .select("id,title,starts_at,ends_at,timezone,status,guest_name,guest_email,meeting_url,calendar_event_id,lead:leads(full_name,email)")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error || !appointment) throw new Error("The appointment could not be loaded for calendar sync.");
  if (appointment.status !== "confirmed") return { synced: false, reason: "not_confirmed" as const };
  if (appointment.calendar_event_id) return { synced: true, alreadySynced: true };

  try {
    const accessToken = await getGoogleAccessToken();
    const lead = Array.isArray(appointment.lead) ? appointment.lead[0] : appointment.lead;
    const guestEmail = appointment.guest_email || lead?.email || undefined;
    const guestName = appointment.guest_name || lead?.full_name || "Client";
    const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";
    const calendarUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?sendUpdates=all`;
    const deterministicEventId = createHash("sha256").update("aderova-appointment:" + appointmentId).digest("hex").slice(0, 32);
    const eventResponse = await fetch(calendarUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        id: deterministicEventId,
        summary: `Aderova consultation: ${appointment.title}`,
        description: [
          `Client: ${guestName}`,
          guestEmail ? `Email: ${guestEmail}` : "",
          appointment.meeting_url ? `Meeting link: ${appointment.meeting_url}` : "",
          "Created by Aderova Digital booking system."
        ].filter(Boolean).join("\n"),
        start: { dateTime: appointment.starts_at, timeZone: appointment.timezone || "Africa/Lagos" },
        end: { dateTime: appointment.ends_at, timeZone: appointment.timezone || "Africa/Lagos" },
        attendees: guestEmail ? [{ email: guestEmail, displayName: guestName }] : undefined,
        reminders: { useDefault: true }
      }),
      signal: AbortSignal.timeout(12_000)
    });
    let event = await eventResponse.json() as { id?: string; htmlLink?: string; error?: { message?: string } };
    if (eventResponse.status === 409) {
      // Deterministic Google event IDs make retries idempotent if a prior request
      // created the event but the database update did not complete.
      const existingResponse = await fetch(`${calendarUrl.split("?")[0]}/${deterministicEventId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(8_000)
      });
      if (existingResponse.ok) event = await existingResponse.json() as typeof event;
    }
    if ((!eventResponse.ok && eventResponse.status !== 409) || !event.id) {
      console.error("Google Calendar event creation failed:", eventResponse.status, event.error?.message || "Unknown error");
      throw new Error("Google Calendar could not create the appointment event.");
    }
    const { error: updateError } = await supabase.from("appointments").update({
      calendar_event_id: event.id,
      calendar_event_url: event.htmlLink || null,
      calendar_sync_status: "synced",
      calendar_sync_error: null
    }).eq("id", appointmentId).is("calendar_event_id", null);
    if (updateError) throw new Error("Calendar event was created but its reference could not be saved.");
    return { synced: true, eventUrl: event.htmlLink || null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Calendar sync failed.";
    await supabase.from("appointments").update({
      calendar_sync_status: "failed",
      calendar_sync_error: message.slice(0, 240)
    }).eq("id", appointmentId).is("calendar_event_id", null);
    throw error;
  }
}
