"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CalendarDays, CheckCircle2, Clock3, LoaderCircle } from "lucide-react";

type Service = { id: string; name: string; description: string | null; duration_minutes: number; requires_approval: boolean };
type Slot = { slot_start: string; slot_end: string; timezone: string };
type BookingResponse = { ok?: boolean; message?: string; error?: string; appointment?: { status: string; startsAt: string; service: string } };

function localDate(value: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function BookingWidget() {
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [timezone, setTimezone] = useState("Africa/Lagos");

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) setTimezone(detected);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/bookings")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Consultation services are unavailable.");
        return body.services as Service[];
      })
      .then((items) => {
        if (!active) return;
        setServices(items);
        setServiceId(items[0]?.id || "");
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (active) { setError(reason instanceof Error ? reason.message : "Could not load consultation services."); setLoading(false); }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!serviceId) { setSlots([]); return; }
    let active = true;
    setSelectedSlot("");
    setSelectedDate("");
    setError("");
    setLoading(true);
    const from = new Date().toLocaleDateString("en-CA", { timeZone: timezone });
    fetch(`/api/bookings?serviceId=${encodeURIComponent(serviceId)}&from=${from}&days=30`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load available times.");
        return body.slots as Slot[];
      })
      .then((items) => {
        if (!active) return;
        setSlots(items);
        const first = items[0];
        if (first) { setSelectedDate(localDate(first.slot_start, first.timezone)); setTimezone(first.timezone); }
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (active) { setError(reason instanceof Error ? reason.message : "Could not load available times."); setLoading(false); }
      });
    return () => { active = false; };
  }, [serviceId, timezone]);

  const dates = useMemo(() => Array.from(new Set(slots.map((slot) => localDate(slot.slot_start, slot.timezone)))), [slots]);
  const daySlots = useMemo(() => slots.filter((slot) => localDate(slot.slot_start, slot.timezone) === selectedDate), [slots, selectedDate]);
  const selectedService = services.find((service) => service.id === serviceId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSlot) { setError("Please choose an available consultation time."); return; }
    setSubmitting(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId, name, email, phone, startsAt: selectedSlot, timezone, note, source: "website", consent })
      });
      const body = await response.json() as BookingResponse;
      if (!response.ok) throw new Error(body.error || "Your booking could not be completed.");
      setSuccess(body.message || "Your consultation request has been received.");
      setName(""); setEmail(""); setPhone(""); setNote(""); setConsent(false); setSelectedSlot("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your booking could not be completed.");
    } finally { setSubmitting(false); }
  }

  if (loading && services.length === 0) return <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-sm text-neutral-500"><LoaderCircle className="mr-2 inline animate-spin" size={16}/> Loading consultation services…</div>;

  return <div className="grid gap-8 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm md:p-9">
    <div><span className="text-xs font-bold uppercase tracking-[.2em] text-[#e5232d]">Book a consultation</span><h2 className="mt-3 text-2xl font-black tracking-tight md:text-3xl">Choose a time that works.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-neutral-600">Select a service and an available time. Confirmed slots are booked automatically; special requests are reviewed by our team.</p></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {success && <p role="status" className="flex gap-2 rounded-xl bg-green-50 p-4 text-sm text-green-800"><CheckCircle2 className="shrink-0" size={18}/>{success}</p>}
    {services.length === 0 ? <div className="rounded-2xl bg-neutral-50 p-6 text-sm leading-7 text-neutral-600">Online consultation booking is being configured. Please use our <a className="font-bold text-[#e5232d] underline" href="/contact">contact form</a> and our team will arrange a time with you.</div> : <form onSubmit={submit} className="grid gap-8">
      <div><label htmlFor="booking-service" className="mb-2 block text-sm font-bold">Consultation type</label><select id="booking-service" value={serviceId} onChange={(event) => setServiceId(event.target.value)} className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#e5232d]">{services.map((service) => <option key={service.id} value={service.id}>{service.name} · {service.duration_minutes} minutes</option>)}</select>{selectedService?.description && <p className="mt-2 text-xs leading-6 text-neutral-500">{selectedService.description}</p>}</div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="booking-date" className="mb-2 flex items-center gap-2 text-sm font-bold"><CalendarDays size={16}/> Available date</label><select id="booking-date" value={selectedDate} onChange={(event) => { setSelectedDate(event.target.value); setSelectedSlot(""); }} className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm" disabled={!dates.length}>{dates.map((date) => <option key={date} value={date}>{new Date(date + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</option>)}</select></div>
        <div><p className="mb-2 flex items-center gap-2 text-sm font-bold"><Clock3 size={16}/> Available times</p><div className="flex min-h-12 flex-wrap gap-2">{loading ? <span className="text-xs text-neutral-500">Checking availability…</span> : daySlots.length ? daySlots.map((slot) => <button key={slot.slot_start} type="button" onClick={() => { setSelectedSlot(slot.slot_start); setTimezone(slot.timezone); }} className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${selectedSlot === slot.slot_start ? "border-[#e5232d] bg-[#e5232d] text-white" : "border-neutral-300 text-neutral-700 hover:border-[#e5232d]"}`}>{new Date(slot.slot_start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: slot.timezone })}</button>) : <span className="text-xs text-neutral-500">No times on this date. Choose another day.</span>}</div></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="booking-name" className="mb-2 block text-sm font-bold">Full name</label><input id="booking-name" required minLength={2} maxLength={160} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none focus:border-[#e5232d]" placeholder="Your name"/></div>
        <div><label htmlFor="booking-email" className="mb-2 block text-sm font-bold">Email address</label><input id="booking-email" required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none focus:border-[#e5232d]" placeholder="you@example.com"/></div>
        <div><label htmlFor="booking-phone" className="mb-2 block text-sm font-bold">Phone / WhatsApp <span className="font-normal text-neutral-400">(optional)</span></label><input id="booking-phone" maxLength={40} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none focus:border-[#e5232d]" placeholder="+234…"/></div>
        <div><label htmlFor="booking-note" className="mb-2 block text-sm font-bold">What would you like to discuss? <span className="font-normal text-neutral-400">(optional)</span></label><input id="booking-note" maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none focus:border-[#e5232d]" placeholder="A short note about your project"/></div>
      </div>
      <div className="flex flex-col gap-3 border-t border-neutral-100 pt-6 sm:flex-row sm:items-center sm:justify-between"><div className="max-w-lg"><label className="flex items-start gap-2 text-xs leading-6 text-neutral-600"><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1"/> I agree that Aderova Digital may contact me about this consultation. Times are shown in {timezone}.</label></div><button type="submit" disabled={submitting || !selectedSlot || !consent} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#e5232d] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#c91c25] disabled:cursor-not-allowed disabled:opacity-50">{submitting && <LoaderCircle className="animate-spin" size={16}/>} {submitting ? "Submitting…" : "Book consultation"}</button></div>
    </form>}
  </div>;
}

function timeZoneKey(value: string) { return value; }
