"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { AderovaLogo } from "@/components/aderova-logo";
const links = [{ href: "/services", label: "Services" }, { href: "/work", label: "Our work" }, { href: "/about", label: "About" }, { href: "/insights", label: "Insights" }];
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">
    <div className="container flex h-[78px] items-center justify-between">
      <AderovaLogo />
      <nav className="hidden items-center gap-9 md:flex" aria-label="Main navigation">{links.map(link => <Link key={link.href} href={link.href} className="text-[13px] font-semibold text-neutral-600 transition hover:text-[#D91F2A]">{link.label}</Link>)}</nav>
      <Link href="/contact" className="btn btn-dark hidden min-h-[46px] md:inline-flex">Start a project <ArrowUpRight size={16}/></Link>
      <div className="flex items-center gap-2 md:hidden"><Link href="/contact" aria-label="Start a project" title="Start a project" className="grid h-11 w-11 place-items-center bg-[#D91F2A] text-white transition hover:bg-[#b91c25]"><ArrowUpRight size={19}/></Link><button className="grid h-11 w-11 place-items-center border border-black/10" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>{open ? <X/> : <Menu/>}</button></div>
    </div>
    {open && <nav className="border-t border-black/10 bg-white px-5 py-5 md:hidden" aria-label="Mobile navigation">{links.map(link => <Link onClick={() => setOpen(false)} key={link.href} href={link.href} className="block border-b border-black/5 py-4 text-sm font-bold">{link.label}</Link>)}<Link onClick={() => setOpen(false)} href="/contact" className="btn btn-red mt-5 w-full">Start a project <ArrowUpRight size={16}/></Link></nav>}
  </header>;
}
