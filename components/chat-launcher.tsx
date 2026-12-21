"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bot, LoaderCircle, MessageCircle, Send, X } from "lucide-react";

type ChatMessage = { role: "user" | "assistant"; content: string };

const welcome: ChatMessage = { role: "assistant", content: "Hello! I’m the Aderova Digital assistant. I can help you explore our websites, e-commerce, digital marketing, CRM and AI automation services. What would you like to build or improve?" };

export function ChatLauncher() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || busy) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant could not reply.");
      setMessages(current => [...current, { role: "assistant", content: data.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
    {open && <section className="mb-2 flex h-[min(520px,calc(100dvh-112px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-2xl sm:mb-3 sm:h-[min(590px,calc(100dvh-110px))] sm:w-[min(390px,calc(100vw-40px))]" aria-label="Aderova AI assistant">
      <header className="flex shrink-0 items-center justify-between bg-[#171717] px-3 py-3 text-white sm:px-4 sm:py-4">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#e5232d]"><Bot size={20}/></span><div><p className="text-sm font-black">Aderova Assistant</p><p className="mt-1 text-[10px] text-white/55">Digital growth, made clearer</p></div></div>
        <button onClick={() => setOpen(false)} aria-label="Close assistant" className="p-2 text-white/70 hover:text-white"><X size={18}/></button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#f8f7f5] p-3 sm:p-4" aria-live="polite">
        {messages.map((message, index) => <div key={index} className={message.role === "user" ? "ml-8 rounded-2xl rounded-br-sm bg-[#e5232d] px-3 py-3 text-xs leading-6 text-white" : "mr-5 rounded-2xl rounded-bl-sm border border-black/5 bg-white px-3 py-3 text-xs leading-6 text-neutral-700"}>{message.content}</div>)}
        {busy && <div className="mr-5 flex items-center gap-2 rounded-2xl bg-white px-3 py-3 text-xs text-neutral-500"><LoaderCircle size={15} className="animate-spin"/> Thinking through that…</div>}
        {error && <p className="rounded-lg bg-red-50 p-3 text-[11px] leading-5 text-red-700">{error}</p>}
      </div>
      <form onSubmit={sendMessage} className="shrink-0 border-t border-black/10 bg-white p-2.5 sm:p-3">
        <div className="flex items-end gap-2"><textarea value={draft} onChange={event => setDraft(event.target.value)} rows={2} maxLength={3000} placeholder="Ask about our services…" className="min-h-[42px] max-h-24 flex-1 resize-none rounded-xl border border-neutral-200 px-3 py-2 text-[13px] leading-5 outline-none focus:border-[#e5232d]" /><button disabled={busy || !draft.trim()} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e5232d] text-white disabled:opacity-40"><Send size={17}/></button></div>
        <div className="mt-2 flex items-center justify-between"><Link href="/contact" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 text-[10px] font-bold text-[#d91f2a]">Talk to our team <ArrowUpRight size={12}/></Link><span className="text-[9px] text-neutral-400">AI can make mistakes</span></div>
      </form>
    </section>}
    <button onClick={() => setOpen(!open)} aria-label={open ? "Close assistant" : "Open Aderova assistant"} className="ml-auto grid h-14 w-14 place-items-center rounded-full bg-[#e5232d] text-white shadow-xl transition hover:scale-105">{open ? <X/> : <MessageCircle/>}</button>
  </div>;
}
