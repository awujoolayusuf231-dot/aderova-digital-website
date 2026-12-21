"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Activity, BookOpen, BriefcaseBusiness, CalendarDays, FileText, Inbox, LayoutDashboard, Menu, MessageCircle, MessageSquare, ReceiptText, Settings, Users, UserRoundCog, X } from "lucide-react";

const icons = { LayoutDashboard, Inbox, BriefcaseBusiness, ReceiptText, MessageSquare, MessageCircle, FileText, CalendarDays, BookOpen, UserRoundCog, Users, Activity, Settings };

type Item = { href: string; label: string; icon: string; exact?: boolean };

export function AdminMobileNav({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  return <>
    <button className="admin-mobile-menu" type="button" aria-label={open ? "Close workspace navigation" : "Open workspace navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? <X size={19} /> : <Menu size={19} />}<span>Menu</span>
    </button>
    {open && <div className="admin-mobile-overlay" onClick={() => setOpen(false)}>
      <nav className="admin-mobile-drawer" aria-label="Workspace navigation" onClick={event => event.stopPropagation()}>
        <div className="admin-mobile-drawer-head"><strong>Workspace menu</strong><button type="button" aria-label="Close menu" onClick={() => setOpen(false)}><X size={19}/></button></div>
        {items.map(item => { const Icon = icons[item.icon as keyof typeof icons]; const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/"); return <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={active ? "admin-mobile-link active" : "admin-mobile-link"}>{Icon ? <Icon size={18}/> : null}<span>{item.label}</span></Link>; })}
      </nav>
    </div>}
  </>;
}
