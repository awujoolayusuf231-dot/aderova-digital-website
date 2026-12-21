"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const links = [{ href: "/services", label: "Services" }, { href: "/work", label: "Our work" }, { href: "/about", label: "About" }, { href: "/insights", label: "Insights" }];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">
      <div className="container flex h-[78px] items-center justify-between">
        <Link href="/" className="flex items-center gap-3" aria-label="Aderova Digital home">
          <span className="grid h-9 w-9 place-items-center bg-[#e5232d] text-xl font-black text-white">A</span>
          <span className="text-[15px] font-black tracking-[-.055em]">ADEROVA<span className="text-[#e5232d]">.</span><span className="ml-1 font-medium tracking-normal text-neutral-500">DIGITAL</span></span>
        </Link>
        <nav className="hidden items-center gap-9 md:flex" aria-label="Main navigation">
          {links.map(link => <Link key={link.href} href={link.href} className="text-[13px] font-semibold text-neutral-600 transition hover:text-[#e5232d]">{link.label}</Link>)}
        </nav>
        <Link href="/contact" className="btn btn-dark hidden min-h-[46px] md:inline-flex">Start a project <ArrowUpRight size={16}/></Link>
        <button className="grid h-11 w-11 place-items-center border border-black/10 md:hidden" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>{open ? <X/> : <Menu/>}</button>
      </div>
      {open && <nav className="border-t border-black/10 bg-white px-5 py-5 md:hidden" aria-label="Mobile navigation">{links.map(link => <Link onClick={() => setOpen(false)} key={link.href} href={link.href} className="block border-b border-black/5 py-4 text-sm font-bold">{link.label}</Link>)}<Link onClick={() => setOpen(false)} href="/contact" className="btn btn-red mt-5 w-full">Start a project <ArrowUpRight size={16}/></Link></nav>}
    </header>
  );
}