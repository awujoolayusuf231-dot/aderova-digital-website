import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, BookOpen, BriefcaseBusiness, CalendarDays, FileText, Inbox, LayoutDashboard, LogOut, MessageCircle, MessageSquare, ReceiptText, Settings, Users, UserRoundCog } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOutAdmin } from "@/app/admin/actions";
import { AderovaLogo } from "@/components/aderova-logo";
import { NotificationCenter } from "@/components/notification-center";
import { AdminMobileNav } from "@/components/admin/admin-mobile-nav";
import "../admin.css";

const navigation = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/leads", label: "Leads & enquiries", icon: Inbox },
  { href: "/admin/projects", label: "Client projects", icon: BriefcaseBusiness },
  { href: "/admin/invoices", label: "Invoices & payments", icon: ReceiptText },
  { href: "/admin/conversations", label: "Conversations", icon: MessageSquare },
  { href: "/admin/messages", label: "Client messages", icon: MessageCircle },
  { href: "/admin/proposals", label: "Proposals", icon: FileText },
  { href: "/admin/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/admin/knowledge", label: "Knowledge base", icon: BookOpen },
  { href: "/admin/clients", label: "Client accounts", icon: UserRoundCog },
  { href: "/admin/team", label: "Team & access", icon: Users },
  { href: "/admin/activity", label: "Activity log", icon: Activity },
  { href: "/admin/settings", label: "Settings", icon: Settings }
];

export default async function AdminWorkspaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const appMetadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = appMetadata?.role;
  if (error || !claims) redirect("/admin/login");
  if (!["owner", "admin", "sales", "support", "editor"].includes(String(role || ""))) {
    return <section className="admin-denied"><AderovaLogo /><span className="admin-kicker">ACCESS RESTRICTED</span><h1>This account is not authorised.</h1><p>Your sign-in succeeded, but this account has not been granted Aderova platform access. Contact the platform owner.</p><form action={signOutAdmin}><button className="admin-button-secondary" type="submit">Sign out</button></form></section>;
  }
  const userId = String(claims.sub || "");
  const email = typeof claims.email === "string" ? claims.email : "Authenticated team member";
  const visibleNavigation = navigation.filter((item) => item.href !== "/admin/clients" || ["owner", "admin"].includes(String(role)));
  const mobileItems = visibleNavigation.map(item => ({ href: item.href, label: item.label, icon: item.href === "/admin" ? "LayoutDashboard" : item.href === "/admin/leads" ? "Inbox" : item.href === "/admin/projects" ? "BriefcaseBusiness" : item.href === "/admin/invoices" ? "ReceiptText" : item.href === "/admin/conversations" ? "MessageSquare" : item.href === "/admin/messages" ? "MessageCircle" : item.href === "/admin/proposals" ? "FileText" : item.href === "/admin/appointments" ? "CalendarDays" : item.href === "/admin/knowledge" ? "BookOpen" : item.href === "/admin/clients" ? "UserRoundCog" : item.href === "/admin/team" ? "Users" : item.href === "/admin/activity" ? "Activity" : "Settings", exact: item.exact }));
  const { data: notifications } = await supabase.from("user_notifications").select("id,type,title,body,href,read_at,created_at").eq("recipient_user_id", userId).order("created_at", { ascending: false }).limit(6);
  return <div className="admin-shell">
    <aside className="admin-sidebar"><Link href="/" className="admin-brand"><AderovaLogo /></Link><div className="admin-side-label">WORKSPACE</div><nav className="admin-nav">{visibleNavigation.map((item) => { const Icon = item.icon; return <Link key={item.href} href={item.href} className="admin-nav-link"><Icon size={17} /><span>{item.label}</span></Link>; })}</nav>
      <div className="admin-sidebar-bottom"><span className="admin-side-label">SIGNED IN AS</span><strong>{email}</strong><span className="admin-role">{String(role).toUpperCase()}</span><form action={signOutAdmin}><button className="admin-signout" type="submit"><LogOut size={16} /> Sign out</button></form></div>
    </aside>
    <div className="admin-main"><header className="admin-topbar"><div className="admin-topbar-left"><AdminMobileNav items={mobileItems} /><div><span className="admin-topbar-label">ADEROVA DIGITAL</span><span className="admin-topbar-divider">/</span><span>Management workspace</span></div></div><span className="admin-secure"><span /> Secure session</span></header>
      <main className="admin-content"><NotificationCenter notifications={notifications || []} />{children}</main>
    </div>
  </div>;
}
