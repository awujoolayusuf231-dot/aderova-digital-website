"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { syncConfirmedAppointment } from "@/lib/google-calendar";

async function bookingAdminContext() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  if (error || !claims || !["owner", "admin"].includes(role)) {
    throw new Error("Only the owner or an admin can configure consultation bookings.");
  }
  return { supabase, userId: typeof claims.sub === "string" ? claims.sub : null };
}

export async function saveBookingService(formData: FormData) {
  const id = String(formData.get("serviceId") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const duration = Number(formData.get("durationMinutes"));
  const buffer = Number(formData.get("bufferMinutes") || 0);
  const displayOrder = Number(formData.get("displayOrder") || 0);
  const requiresApproval = formData.get("requiresApproval") === "on";
  const isActive = formData.get("isActive") === "on";
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid consultation service.");
  if (name.length < 3 || name.length > 100) throw new Error("Service name must be 3–100 characters.");
  if (description.length > 500) throw new Error("Description must be no more than 500 characters.");
  if (!Number.isInteger(duration) || duration < 15 || duration > 240) throw new Error("Duration must be between 15 and 240 minutes.");
  if (!Number.isInteger(buffer) || buffer < 0 || buffer > 120) throw new Error("Buffer must be between 0 and 120 minutes.");
  if (!Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 1000) throw new Error("Invalid display order.");
  const { supabase } = await bookingAdminContext();
  const payload = { name, description: description || null, duration_minutes: duration, buffer_minutes: buffer, requires_approval: requiresApproval, is_active: isActive, display_order: displayOrder };
  const query = id
    ? supabase.from("booking_services").update(payload).eq("id", id)
    : supabase.from("booking_services").insert(payload);
  const { error } = await query;
  if (error) throw new Error(error.message || "Consultation service could not be saved.");
  revalidatePath("/admin/appointments");
  revalidatePath("/book");
}

export async function saveBookingAvailability(formData: FormData) {
  const weekday = Number(formData.get("weekday"));
  const startTime = String(formData.get("startTime") || "");
  const endTime = String(formData.get("endTime") || "");
  const interval = Number(formData.get("slotIntervalMinutes") || 30);
  const timezone = String(formData.get("timezone") || "Africa/Lagos").trim();
  const isActive = formData.get("isActive") === "on";
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new Error("Choose a valid weekday.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || startTime >= endTime) throw new Error("Choose a valid working-hours range.");
  if (![15, 30, 45, 60, 90, 120].includes(interval)) throw new Error("Choose a valid slot interval.");
  try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }); } catch { throw new Error("Enter a valid IANA timezone."); }
  const { supabase } = await bookingAdminContext();
  const { error } = await supabase.from("booking_availability").upsert({
    weekday, start_time: startTime, end_time: endTime, slot_interval_minutes: interval, timezone, is_active: isActive
  }, { onConflict: "weekday" });
  if (error) throw new Error(error.message || "Availability could not be saved.");
  revalidatePath("/admin/appointments");
  revalidatePath("/book");
}

function localDateTimeToIso(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Choose a valid blocked time.");
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(target));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0);
  const represented = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(target - (represented - target)).toISOString();
}

export async function createBookingBlock(formData: FormData) {
  const startsAt = String(formData.get("startsAt") || "");
  const endsAt = String(formData.get("endsAt") || "");
  const timezone = String(formData.get("timezone") || "Africa/Lagos").trim();
  const reason = String(formData.get("reason") || "").trim();
  let startIso: string;
  let endIso: string;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    startIso = localDateTimeToIso(startsAt, timezone);
    endIso = localDateTimeToIso(endsAt, timezone);
  } catch { throw new Error("Choose valid dates and an IANA timezone."); }
  if (new Date(endIso) <= new Date(startIso)) throw new Error("End time must be after the start time.");
  if (reason.length > 300) throw new Error("Reason must be no more than 300 characters.");
  const { supabase, userId } = await bookingAdminContext();
  const { error } = await supabase.from("booking_blocks").insert({
    starts_at: startIso, ends_at: endIso, reason: reason || null, created_by: userId
  });
  if (error) throw new Error(error.message || "The blocked period could not be saved.");
  revalidatePath("/admin/appointments");
  revalidatePath("/book");
}

export async function reviewBookingRequest(formData: FormData) {
  const appointmentId = String(formData.get("appointmentId") || "").trim();
  const decision = String(formData.get("decision") || "");
  const meetingUrl = String(formData.get("meetingUrl") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(appointmentId)) throw new Error("Invalid appointment reference.");
  if (!["approve", "decline"].includes(decision)) throw new Error("Choose a valid booking decision.");
  if (meetingUrl) {
    try {
      const parsed = new URL(meetingUrl);
      if (parsed.protocol !== "https:" || meetingUrl.length > 1000) throw new Error();
    } catch { throw new Error("Enter a valid HTTPS meeting URL."); }
  }

  const { supabase } = await bookingAdminContext();
  const { data: appointment, error } = await supabase.from("appointments")
    .update({
      status: decision === "approve" ? "confirmed" : "cancelled",
      meeting_url: decision === "approve" ? (meetingUrl || null) : null
    })
    .eq("id", appointmentId)
    .eq("status", "requested")
    .select("id,guest_name,guest_email,title,starts_at,timezone,meeting_url,status")
    .maybeSingle();

  if (error) throw new Error(error.message || "Booking request could not be updated.");
  if (!appointment) throw new Error("This booking request has already been reviewed or no longer exists.");

  if (decision === "approve") {
    try {
      await syncConfirmedAppointment(appointment.id);
    } catch {
      // Keep the owner decision even if Google Calendar is temporarily unavailable.
      console.error("Google Calendar sync deferred after appointment approval.");
    }
  }

  // Notify the visitor only after the database confirms the review decision.
  // Email delivery is best-effort and never rolls back the appointment decision.
  const resendKey = process.env.RESEND_API_KEY;
  const sender = process.env.LEADS_FROM_EMAIL;
  if (resendKey && sender && appointment.guest_email) {
    const approved = decision === "approve";
    const startsLabel = new Date(appointment.starts_at).toLocaleString("en-GB", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: appointment.timezone || "Africa/Lagos"
    });
    const message = approved
      ? `Hello ${appointment.guest_name || "there"},

Your Aderova consultation request has been approved.

Service: ${appointment.title}
Date and time: ${startsLabel} (${appointment.timezone || "Africa/Lagos"})
${appointment.meeting_url ? `Meeting link: ${appointment.meeting_url}` : "Our team will share the meeting link with you before the session."}

If you need to make a change, please reply to this email or contact us through https://aderova.online/contact.

Aderova Digital`
      : `Hello ${appointment.guest_name || "there"},

Thank you for requesting a consultation with Aderova Digital. Unfortunately, we cannot accommodate the requested time.

Please choose another available time at https://aderova.online/book or contact us at https://aderova.online/contact.

Aderova Digital`;

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: sender,
          to: [appointment.guest_email],
          subject: approved ? "Your Aderova consultation is approved" : "Update on your Aderova consultation request",
          text: message
        }),
        signal: AbortSignal.timeout(8_000)
      });
      if (!response.ok) console.error("Booking review email delivery failed:", response.status);
    } catch {
      console.error("Booking review email delivery failed: network error");
    }
  }

  revalidatePath("/admin/appointments");
  revalidatePath("/book");
}


export async function retryCalendarSync(formData: FormData) {
  const appointmentId = String(formData.get("appointmentId") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(appointmentId)) throw new Error("Invalid appointment reference.");
  await bookingAdminContext();
  try {
    await syncConfirmedAppointment(appointmentId);
  } catch {
    throw new Error("Google Calendar sync could not be completed. Check the integration connection and try again.");
  }
  revalidatePath("/admin/appointments");
}
