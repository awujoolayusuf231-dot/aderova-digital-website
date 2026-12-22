"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bot, CalendarDays, CheckCircle2, Clock3, LoaderCircle, MessageCircle, Send, X } from "lucide-react";

type ChatMessage = { role: "user" | "assistant"; content: string };
type PendingBooking = {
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
type AssistantResponse = { answer?: string; error?: string; pendingBooking?: PendingBooking; bookingDraftReady?: boolean };

const welcome: ChatMessage = {
  role: "assistant",
  content: "Hello! I’m the Aderova Digital assistant. I can help you explore our services and arrange a consultation. What would you like to build or improve?"
};

function formatBookingTime(value: string, timezone: string) {
  return new Date(value).toLocaleString("en-GB", {
    weekday: "long", day: "numeric", month: "long",
    hour: "numeric", minute: "2-digit", timeZone: timezone
  });
}

export function ChatLauncher() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [contactConsent, setContactConsent] = useState(false);
  const conversationRef = useRef<HTMLDivElement>(null);

  // On phones, the booking card can be taller than the visible chat area.
  // Move the conversation viewport to the newest content when a reply or card arrives.
  useEffect(() => {
    const viewport = conversationRef.current;
    if (!viewport) return;
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: pendingBooking ? "smooth" : "auto" });
  }, [messages, pendingBooking, busy, error]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || busy || confirming) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");
    // A new conversation turn invalidates an unconfirmed draft. The visitor can ask
    // the assistant to prepare a fresh one after reviewing the new details.
    setPendingBooking(null);
    setContactConsent(false);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12) })
      });
      const data = await response.json() as AssistantResponse;
      if (!response.ok) throw new Error(data.error || "The assistant could not reply.");
      // Render the confirmation card only from the server-validated draft.
      const draft = data.bookingDraftReady === true && data.pendingBooking
        ? data.pendingBooking
        : null;
      setPendingBooking(draft);
      setContactConsent(false);
      setMessages(current => [...current, {
        role: "assistant",
        content: data.answer || (draft
          ? "Your consultation draft is ready. Review the booking card below to confirm."
          : "I couldn't prepare a booking draft yet. Please check the details and try again.")
      }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmBooking() {
    if (!pendingBooking || !contactConsent || confirming) return;
    setConfirming(true);
    setError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: pendingBooking.serviceId,
          name: pendingBooking.name,
          email: pendingBooking.email,
          phone: pendingBooking.phone,
          startsAt: pendingBooking.startsAt,
          timezone: pendingBooking.timezone,
          note: pendingBooking.note,
          source: "assistant",
          consent: true
        })
      });
      const data = await response.json() as { error?: string; message?: string; appointment?: { status: string } };
      if (!response.ok) throw new Error(data.error || "Your consultation could not be booked. Please try another time.");
      setMessages(current => [...current, {
        role: "assistant",
        content: data.message || "Your consultation request has been submitted."
      }]);
      setPendingBooking(null);
      setContactConsent(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your booking could not be completed.");
    } finally {
      setConfirming(false);
    }
  }

  return <div className="fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
    {open && <section className="mb-2 flex h-[min(600px,calc(100dvh-112px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-2xl sm:mb-3 sm:h-[min(650px,calc(100dvh-110px))] sm:w-[min(390px,calc(100vw-40px))]" aria-label="Aderova AI assistant">
      <header className="flex shrink-0 items-center justify-between bg-[#171717] px-3 py-3 text-white sm:px-4 sm:py-4">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#e5232d]"><Bot size={20}/></span><div><p className="text-sm font-black">Aderova Assistant</p><p className="mt-1 text-[10px] text-white/55">Digital growth, made clearer</p></div></div>
        <button onClick={() => setOpen(false)} aria-label="Close assistant" className="p-2 text-white/70 hover:text-white"><X size={18}/></button>
      </header>
      <div ref={conversationRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#f8f7f5] p-3 sm:p-4" aria-live="polite">
        {messages.map((message, index) => <div key={index} className={message.role === "user" ? "ml-8 rounded-2xl rounded-br-sm bg-[#e5232d] px-3 py-3 text-xs leading-6 text-white" : "mr-5 whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-black/5 bg-white px-3 py-3 text-xs leading-6 text-neutral-700"}>{message.content}</div>)}
        {busy && <div className="mr-5 flex items-center gap-2 rounded-2xl bg-white px-3 py-3 text-xs text-neutral-500"><LoaderCircle size={15} className="animate-spin"/> Thinking through that…</div>}
        {pendingBooking && <div className="rounded-2xl border border-[#e5232d]/25 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-black text-neutral-900"><CalendarDays size={17} className="text-[#e5232d]"/> Review your consultation</div>
          <p className="mt-3 text-sm font-bold">{pendingBooking.serviceName}</p>
          <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-neutral-600"><Clock3 size={14} className="mt-0.5 shrink-0"/>{formatBookingTime(pendingBooking.startsAt, pendingBooking.timezone)} ({pendingBooking.timezone})</p>
          <div className="mt-3 space-y-1 border-t border-neutral-100 pt-3 text-xs text-neutral-600">
            <p><strong>Name:</strong> {pendingBooking.name}</p>
            <p><strong>Email:</strong> {pendingBooking.email}</p>
            {pendingBooking.phone && <p><strong>Phone:</strong> {pendingBooking.phone}</p>}
            <p><strong>Duration:</strong> {pendingBooking.durationMinutes} minutes</p>
          </div>
          <label className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-neutral-600">
            <input type="checkbox" checked={contactConsent} onChange={event => setContactConsent(event.target.checked)} className="mt-1 accent-[#e5232d]"/>
            I agree that Aderova Digital may contact me about this consultation request.
          </label>
          <button type="button" onClick={confirmBooking} disabled={!contactConsent || confirming} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#e5232d] px-4 py-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
            {confirming ? <><LoaderCircle size={15} className="animate-spin"/> Submitting…</> : <><CheckCircle2 size={15}/> Confirm booking</>}
          </button>
          <p className="mt-2 text-[10px] leading-4 text-neutral-400">This time is not reserved until you confirm. Availability is checked again when you submit.</p>
          <button type="button" onClick={() => { setPendingBooking(null); setContactConsent(false); }} className="mt-2 w-full text-center text-[11px] font-semibold text-neutral-500 underline">Cancel this draft</button>
        </div>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-[11px] leading-5 text-red-700">{error}</p>}
      </div>
      <form onSubmit={sendMessage} className="shrink-0 border-t border-black/10 bg-white p-2.5 sm:p-3">
        <div className="flex items-end gap-2"><textarea value={draft} onChange={event => setDraft(event.target.value)} rows={2} maxLength={3000} placeholder="Ask about our services or book a consultation…" className="min-h-[42px] max-h-24 flex-1 resize-none rounded-xl border border-neutral-200 px-3 py-2 text-[13px] leading-5 outline-none focus:border-[#e5232d]"/><button disabled={busy || confirming || !draft.trim()} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e5232d] text-white disabled:opacity-40"><Send size={17}/></button></div>
        <div className="mt-2 flex items-center justify-between"><Link href="/contact" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 text-[10px] font-bold text-[#d91f2a]">Talk to our team <ArrowUpRight size={12}/></Link><span className="text-[9px] text-neutral-400">AI can make mistakes</span></div>
      </form>
    </section>}
    <button onClick={() => setOpen(!open)} aria-label={open ? "Close assistant" : "Open Aderova assistant"} className="ml-auto grid h-14 w-14 place-items-center rounded-full bg-[#e5232d] text-white shadow-xl transition hover:scale-105">{open ? <X/> : <MessageCircle/>}</button>
  </div>;
}
