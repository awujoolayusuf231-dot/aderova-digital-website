import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const serviceIdSchema = z.string().uuid();
const availabilitySchema = z.object({
  serviceId: serviceIdSchema,
  from: z.string().date().optional(),
  days: z.number().int().min(1).max(30).optional()
});
const prepareSchema = z.object({
  serviceId: serviceIdSchema,
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).default(""),
  startsAt: z.string().datetime({ offset: true }),
  timezone: z.string().trim().min(1).max(80).default("Africa/Lagos"),
  note: z.string().trim().max(2000).default("")
});

export type PendingBooking = {
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  name: string;
  email: string;
  phone: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  note: string;
};

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Booking service is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function executeBookingAssistantTool(
  name: string,
  rawArgs: Record<string, unknown>
): Promise<{ result: Record<string, unknown>; pendingBooking?: PendingBooking }> {
  const supabase = getAdminClient();

  if (name === "get_consultation_services") {
    const { data, error } = await supabase
      .from("booking_services")
      .select("id,name,description,duration_minutes,requires_approval")
      .eq("is_active", true)
      .order("display_order");
    if (error) throw new Error("Consultation services are temporarily unavailable.");
    return { result: { services: data || [] } };
  }

  if (name === "check_consultation_availability") {
    const parsed = availabilitySchema.safeParse(rawArgs);
    if (!parsed.success) throw new Error("Please select a valid consultation service and date range.");
    const { data, error } = await supabase.rpc("get_public_booking_slots", {
      p_service_id: parsed.data.serviceId,
      p_from: parsed.data.from || new Date().toISOString().slice(0, 10),
      p_days: parsed.data.days || 14
    });
    if (error) throw new Error("Consultation availability is temporarily unavailable.");
    return { result: { availableSlots: data || [], timezoneNote: "Each slot includes its IANA timezone." } };
  }

  if (name === "prepare_consultation_booking") {
    const parsed = prepareSchema.safeParse(rawArgs);
    if (!parsed.success) throw new Error("I still need valid name, email, service, date, time and timezone details before preparing this booking.");
    const input = parsed.data;
    const { data: services, error: serviceError } = await supabase
      .from("booking_services")
      .select("id,name,duration_minutes")
      .eq("id", input.serviceId)
      .eq("is_active", true)
      .maybeSingle();
    if (serviceError || !services) throw new Error("That consultation service is no longer available.");

    const localDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: input.timezone, year: "numeric", month: "2-digit", day: "2-digit"
    }).format(new Date(input.startsAt));
    const { data: slots, error: slotsError } = await supabase.rpc("get_public_booking_slots", {
      p_service_id: input.serviceId, p_from: localDate, p_days: 1
    });
    if (slotsError) throw new Error("I couldn't verify that time. Please try again.");
    const selected = (slots || []).find((slot: { slot_start: string }) =>
      new Date(slot.slot_start).getTime() === new Date(input.startsAt).getTime()
    );
    if (!selected) throw new Error("That time is no longer available. Please check availability again.");

    const pendingBooking: PendingBooking = {
      serviceId: services.id,
      serviceName: services.name,
      durationMinutes: services.duration_minutes,
      name: input.name,
      email: input.email.toLowerCase(),
      phone: input.phone,
      startsAt: selected.slot_start,
      endsAt: selected.slot_end,
      timezone: selected.timezone,
      note: input.note
    };
    return {
      pendingBooking,
      result: {
        prepared: true,
        service: services.name,
        startsAt: selected.slot_start,
        endsAt: selected.slot_end,
        timezone: selected.timezone,
        requiresVisitorConfirmation: true,
        instruction: "A booking has only been prepared, not created. Tell the visitor to review the details and press the explicit Confirm booking button. Do not claim it is booked."
      }
    };
  }

  throw new Error("That assistant action is not available.");
}
