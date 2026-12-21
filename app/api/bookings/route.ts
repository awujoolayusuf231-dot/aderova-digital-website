import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { syncConfirmedAppointment } from "@/lib/google-calendar";

export const runtime = "nodejs";

const bookingSchema = z.object({
  serviceId: z.string().uuid(),
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional().default(""),
  startsAt: z.string().datetime({ offset: true }),
  timezone: z.string().trim().min(1).max(80).default("Africa/Lagos"),
  note: z.string().trim().max(2000).optional().default(""),
  source: z.enum(["website", "assistant"]).default("website"),
  consent: z.literal(true),
  website: z.string().max(0).optional().default("")
});

function getClientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip") || "unknown";
}

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Booking service is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawServiceId = url.searchParams.get("serviceId");
    const from = z.string().date().safeParse(url.searchParams.get("from") || new Date().toISOString().slice(0, 10));
    const days = z.coerce.number().int().min(1).max(45).safeParse(url.searchParams.get("days") || "21");
    if (!from.success || !days.success) {
      return NextResponse.json({ error: "Invalid availability request." }, { status: 400 });
    }
    const serviceId = rawServiceId ? z.string().uuid().safeParse(rawServiceId) : null;
    if (rawServiceId && (!serviceId || !serviceId.success)) {
      return NextResponse.json({ error: "Invalid consultation service." }, { status: 400 });
    }
    const supabase = getSupabase();
    const { data: services, error: servicesError } = await supabase
      .from("booking_services").select("id,name,description,duration_minutes,requires_approval")
      .eq("is_active", true).order("display_order");
    if (servicesError) {
      console.error("Booking services lookup failed:", servicesError.code || "UNKNOWN");
      return NextResponse.json({ error: "Consultation services are temporarily unavailable." }, { status: 503 });
    }
    if (!serviceId) return NextResponse.json({ services: services || [], slots: [] });
    const { data: slots, error: slotsError } = await supabase.rpc("get_public_booking_slots", {
      p_service_id: serviceId.data, p_from: from.data, p_days: days.data
    });
    if (servicesError || slotsError) {
      console.error("Booking availability lookup failed:", slotsError?.code || "UNKNOWN");
      return NextResponse.json({ error: "Consultation availability is temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ services: services || [], slots: slots || [] }, {
      headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=60" }
    });
  } catch {
    return NextResponse.json({ error: "Consultation availability is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 8_000) return NextResponse.json({ error: "The booking request is too large." }, { status: 413 });
    let payload: unknown;
    try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid booking request." }, { status: 400 }); }
    const parsed = bookingSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: "Please check your details and select a valid consultation slot." }, { status: 400 });
    if (parsed.data.website) return NextResponse.json({ ok: true }, { status: 200 });

    const supabase = getSupabase();
    const ipHash = createHash("sha256")
      .update((process.env.LEAD_IP_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "") + ":" + getClientIp(request))
      .digest("hex");
    const { data: allowed, error: rateError } = await supabase.rpc("consume_lead_submission", { p_ip_hash: ipHash });
    if (rateError || allowed !== true) {
      return NextResponse.json({ error: rateError ? "Booking is temporarily unavailable." : "Too many booking attempts. Please try again later." }, {
        status: rateError ? 503 : 429,
        headers: rateError ? undefined : { "Retry-After": "3600" }
      });
    }

    const { data, error } = await supabase.rpc("create_public_appointment", {
      p_service_id: parsed.data.serviceId,
      p_name: parsed.data.name,
      p_email: parsed.data.email.toLowerCase(),
      p_phone: parsed.data.phone,
      p_starts_at: parsed.data.startsAt,
      p_timezone: parsed.data.timezone,
      p_note: parsed.data.note,
      p_source: parsed.data.source
    });
    if (error) {
      const conflict = /just been booked|outside the consultation schedule|no longer available|future consultation/i.test(error.message);
      return NextResponse.json({ error: conflict ? error.message : "We could not complete your booking. Please try another slot." }, { status: conflict ? 409 : 400 });
    }
    const booking = Array.isArray(data) ? data[0] : data;
    const confirmed = booking.appointment_status === "confirmed";
    if (confirmed) {
      try {
        await syncConfirmedAppointment(booking.appointment_id);
      } catch {
        // Calendar sync is best-effort; a valid booking must never be rolled back
        // because a third-party calendar is unavailable.
        console.error("Google Calendar sync deferred for a confirmed booking.");
      }
    }
    const startsLabel = new Date(booking.starts_at).toLocaleString("en-GB", {
      dateStyle: "full", timeStyle: "short", timeZone: parsed.data.timezone
    });
    const statusMessage = confirmed
      ? "Your consultation is confirmed."
      : "Your consultation request has been received and is awaiting approval.";
    const resendKey = process.env.RESEND_API_KEY;
    const sender = process.env.LEADS_FROM_EMAIL;
    const ownerEmail = process.env.LEADS_TO_EMAIL;
    if (resendKey && sender) {
      const sendEmail = async (to: string, subject: string, text: string) => {
        try {
          const result = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: sender, to: [to], subject, text }),
            signal: AbortSignal.timeout(8_000)
          });
          if (!result.ok) console.error("Booking email delivery failed:", result.status);
        } catch { console.error("Booking email delivery failed: network error"); }
      };
      await Promise.all([
        sendEmail(parsed.data.email.toLowerCase(), confirmed ? "Your Aderova consultation is confirmed" : "We received your Aderova consultation request",
          `Hello ${parsed.data.name},\n\n${statusMessage}\n\nService: ${booking.service_name}\nDate and time: ${startsLabel} (${parsed.data.timezone})\n\n${confirmed ? "We will share the meeting details with you before the session." : "Our team will review your requested time and contact you with an update."}\n\nAderova Digital\nhttps://aderova.online`),
        ...(ownerEmail ? [sendEmail(ownerEmail, confirmed ? "New confirmed consultation booking" : "Consultation request needs approval",
          `Appointment ID: ${booking.appointment_id}\nName: ${parsed.data.name}\nEmail: ${parsed.data.email}\nPhone: ${parsed.data.phone || "Not provided"}\nService: ${booking.service_name}\nDate and time: ${startsLabel} (${parsed.data.timezone})\nStatus: ${booking.appointment_status}\nNotes: ${parsed.data.note || "None"}`)] : [])
      ]);
    }
    return NextResponse.json({
      ok: true,
      appointment: { id: booking.appointment_id, status: booking.appointment_status, startsAt: booking.starts_at, endsAt: booking.ends_at, service: booking.service_name },
      message: statusMessage
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "The booking service is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}
