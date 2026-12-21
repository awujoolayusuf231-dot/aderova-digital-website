import Link from "next/link";
import { ArrowUpRight, Instagram, Linkedin } from "lucide-react";

export function SiteFooter() {
  return <footer className="bg-[#151515] text-white">
    <div className="container grid gap-14 py-20 md:grid-cols-[1.4fr_.7fr_.7fr]">
      <div><Link href="/" className="text-xl font-black tracking-[-.06em]">ADEROVA<span className="text-[#e5232d]">.</span> DIGITAL</Link><p className="mt-6 max-w-sm text-sm leading-7 text-white/55">We bring strategy, technology and creative thinking together to help ambitious businesses move forward.</p><p className="mt-8 text-xs uppercase tracking-[.18em] text-white/35">Built for what comes next.</p></div>
      <div><p className="mb-5 text-xs font-bold uppercase tracking-[.17em] text-white/40">Explore</p><div className="grid gap-4 text-sm text-white/75"><Link href="/services">Services</Link><Link href="/work">Our work</Link><Link href="/about">About us</Link><Link href="/insights">Insights</Link></div></div>
      <div><p className="mb-5 text-xs font-bold uppercase tracking-[.17em] text-white/40">Start a conversation</p><Link href="/contact" className="inline-flex items-center gap-2 text-lg font-semibold">Tell us what you’re building <ArrowUpRight size={18}/></Link><div className="mt-8 flex gap-3"><a aria-label="LinkedIn" href="https://www.linkedin.com/" target="_blank" rel="noreferrer" className="grid h-10 w-10 place-items-center border border-white/20"><Linkedin size={16}/></a><a aria-label="Instagram" href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="grid h-10 w-10 place-items-center border border-white/20"><Instagram size={16}/></a></div></div>
    </div>
    <div className="border-t border-white/10"><div className="container flex flex-col justify-between gap-3 py-6 text-xs text-white/40 md:flex-row"><span>© {new Date().getFullYear()} Aderova Digital. All rights reserved.</span><span>Strategy · Design · Technology · Growth</span></div></div>
  </footer>;
}