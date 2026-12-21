"use client";

import { MessageCircle, X, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import Link from "next/link";

export function ChatLauncher() {
  const [open, setOpen] = useState(false);
  return <div className="fixed bottom-5 right-5 z-40">
    {open && <div className="mb-3 w-[min(330px,calc(100vw-40px))] border border-black/10 bg-white p-5 shadow-2xl">
      <div className="flex items-start justify-between"><div><p className="text-sm font-black">Let’s make progress.</p><p className="mt-1 text-xs text-neutral-500">Tell us what your business is working towards.</p></div><button onClick={() => setOpen(false)} aria-label="Close"><X size={17}/></button></div>
      <Link href="/contact" onClick={() => setOpen(false)} className="btn btn-red mt-5 w-full">Talk to our team <ArrowUpRight size={15}/></Link>
      <p className="mt-3 text-[10px] text-neutral-400">An automated assistant will be introduced in a later release.</p>
    </div>}
    <button onClick={() => setOpen(!open)} aria-label={open ? "Close contact panel" : "Open contact panel"} className="grid h-14 w-14 place-items-center rounded-full bg-[#e5232d] text-white shadow-xl transition hover:scale-105">{open ? <X/> : <MessageCircle/>}</button>
  </div>;
}