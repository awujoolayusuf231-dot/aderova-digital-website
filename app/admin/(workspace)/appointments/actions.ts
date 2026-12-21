"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
    weekday, start_time: startTime, end_time: endTime, slot_interval_minutes: interval, timezone, is_active
  }, { onConflict: "weekday" });
  if (error) throw new Error(error.message || "Availability could not be saved.");
  revalidatePath("/admin/appointments");
  revalidatePath("/book");
}

function localDateTimeToIso(value: string, timezone: string) {
  if (!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/.test(value)) throw new Error("Choose a valid blocked time.");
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
      if (!["https:", "http:"].includes(parsed.protocol) || meetingUrl.length > 1000) throw new Error();
    } catch { throw new Error("Enter a valid meeting URL."); }
  }
  const { supabase } = await bookingAdminContext();
  const { error } = await supabase.from("appointments")
    .update({ status: decision === "approve" ? "confirmed" : "cancelled", meeting_url: decision === "approve" ? (meetingUrl || null) : null })
    .eq("id", appointmentId).eq("status", "requested");
  if (error) throw new Error(error.message || "Booking request could not be updated.");
  revalidatePath("/admin/appointments");
}
