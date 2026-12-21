import Link from "next/link";
import { Activity, ArrowUpRight, BookOpen, Bot, BriefcaseBusiness, CalendarDays, CheckCircle2, CircleAlert, Globe2, KeyRound, Mail, ShieldCheck, Users } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCalendarConnection } from "@/lib/google-calendar";

export const metadata = { title: "Settings" };

function Status({ ready, readyLabel = "Configured", pendingLabel = "Needs setup" }: { ready: boolean; readyLabel?: string; pendingLabel?: string }) {
  return <span className={ready ? "admin-setting-status ready" : "admin-setting-status pending"}>{ready ? <CheckCircle2 size={14}/> : <CircleAlert size={14}/>} {ready ? readyLabel : pendingLabel}</span>;
}

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const [{ data }, { count: staffCount }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("staff_members").select("user_id", { count: "exact", head: true }).eq("is_active", true)
  ]);
  const claims = data?.claims as Record<string,unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string,unknown> | undefined;
  const role = String(metadata?.role || "Not assigned");
  const email = typeof claims?.email === "string" ? claims.email : "Unavailable";
  const supabaseReady = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const serviceReady = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const aiReady = Boolean(process.env.OPENAI_API_KEY);
  const mailReady = Boolean(process.env.RESEND_API_KEY && process.env.LEADS_FROM_EMAIL);
  const pulseReady = Boolean(process.env.ADEROVA_PULSE_METRICS_URL && process.env.ADEROVA_PULSE_METRICS_TOKEN);\n  let calendarConnection: Awaited<ReturnType<typeof getCalendarConnection>> = null;\n  if (["owner", "admin"].includes(role)) {\n    try { calendarConnection = await getCalendarConnection(); } catch { calendarConnection = null; }\n  }\n  const calendarConfigured = Boolean(process.env.GOOGLE_CALENDAR_CLIENT_ID && process.env.GOOGLE_CALENDAR_CLIENT_SECRET && process.env.GOOGLE_CALENDAR_ENCRYPTION_KEY);
  
  return <div className="admin-page admin-settings-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">WORKSPACE CONTROL CENTRE</span><h1>Settings<span>.</span></h1><p>Manage your account, integrations and the systems powering Aderova Digital.</p></div><span className="admin-count">OWNER WORKSPACE</span></div>
    <section className="admin-settings-hero"><div><span className="admin-settings-eyebrow">ADEROVA DIGITAL / PLATFORM HEALTH</span><h2>Your workspace,<br/><em>under control.</em></h2><p>Review the services connected to this workspace. Secret credentials are never displayed here.</p></div><div className="admin-settings-hero-mark"><ShieldCheck size={38}/><strong>Protected<br/>workspace</strong></div></section>
    <div className="admin-settings-section-title"><div><span className="admin-kicker">01 / IDENTITY</span><h2>Account & access</h2></div><Link href="/admin/team">Manage team <ArrowUpRight size={15}/></Link></div>
    <section className="admin-settings-grid">
      <article className="admin-settings-card admin-settings-account"><div className="admin-settings-card-icon"><Users size={19}/></div><span className="admin-kicker">SIGNED-IN ACCOUNT</span><h3>{email}</h3><p>Current role: <strong>{role.toUpperCase()}</strong></p><small>{staffCount ?? 0} active workspace member{staffCount === 1 ? "" : "s"}</small></article>
      <article className="admin-settings-card"><div className="admin-settings-card-icon"><Globe2 size={19}/></div><span className="admin-kicker">PUBLIC WEBSITE</span><h3>aderova.online</h3><p>Canonical public website and client entry point.</p><a href="https://aderova.online" target="_blank" rel="noreferrer">Open website <ArrowUpRight size={14}/></a></article>
    </section>
    <div className="admin-settings-section-title"><div><span className="admin-kicker">02 / CONNECTED SERVICES</span><h2>Integrations & configuration</h2></div></div>
    <section className="admin-settings-grid">
      <article className="admin-settings-card"><div className="admin-settings-card-top"><div className="admin-settings-card-icon"><KeyRound size={19}/></div><Status ready={supabaseReady}/></div><span className="admin-kicker">DATABASE & AUTH</span><h3>Supabase</h3><p>Authentication, workspace records and client portal data.</p><small>Project: kovdlitaixdjvqxzyzlh · {serviceReady ? "Server access configured" : "Server access pending"}</small></article>
      <article className="admin-settings-card"><div className="admin-settings-card-top"><div className="admin-settings-card-icon"><Bot size={19}/></div><Status ready={aiReady} readyLabel="API key detected" pendingLabel="API key required"/></div><span className="admin-kicker">AI ASSISTANT</span><h3>OpenAI</h3><p>Power the website assistant with Aderova services, process guidance and approved knowledge articles.</p><small>{aiReady ? "Server-side credential detected. A live test is still required." : "Add OPENAI_API_KEY in Vercel to enable AI responses."}</small><a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">Manage API keys <ArrowUpRight size={14}/></a></article>
      <article className="admin-settings-card"><div className="admin-settings-card-top"><div className="admin-settings-card-icon"><Mail size={19}/></div><Status ready={mailReady}/></div><span className="admin-kicker">EMAIL DELIVERY</span><h3>Resend</h3><p>Lead notifications and transactional email delivery.</p><small>Requires RESEND_API_KEY and a verified sender address.</small></article>
      <article className="admin-settings-card"><div className="admin-settings-card-top"><div className="admin-settings-card-icon"><CalendarDays size={19}/></div><Status ready={Boolean(calendarConnection)} readyLabel="Connected" pendingLabel={calendarConfigured ? "Not connected" : "Setup required"}/></div><span className="admin-kicker">CONSULTATION SCHEDULING</span><h3>Google Calendar</h3><p>Automatically add confirmed Aderova consultations to the connected Google Calendar and invite the client.</p><small>{calendarConnection ? `Connected account: ${calendarConnection.connected_email}` : "Requires Google OAuth credentials and a secure token encryption key in Vercel."}</small>{["owner", "admin"].includes(role) && <a href="/api/integrations/google-calendar/connect">{calendarConnection ? "Reconnect Google Calendar" : "Connect Google Calendar"} <ArrowUpRight size={14}/></a>}</article>\n      <article className="admin-settings-card"><div className="admin-settings-card-top"><div className="admin-settings-card-icon"><BriefcaseBusiness size={19}/></div><Status ready={pulseReady} readyLabel="Server token configured" pendingLabel="Token setup required"/></div><span className="admin-kicker">BUSINESS INTELLIGENCE</span><h3>Aderova Pulse CRM</h3><p>Live aggregate CRM metrics are read through a restricted server-side Pulse endpoint. No customer names, emails or private records are exposed.</p><small>{pulseReady ? "Server-to-server endpoint and shared token are present. Live endpoint health is checked when dashboards load." : "Set ADEROVA_PULSE_METRICS_URL and ADEROVA_PULSE_METRICS_TOKEN in Vercel Preview."}</small><a href="https://aderovapulse.vercel.app" target="_blank" rel="noreferrer">Open Pulse CRM <ArrowUpRight size={14}/></a></article>
    </section>
    <div className="admin-settings-section-title"><div><span className="admin-kicker">03 / GOVERNANCE</span><h2>Knowledge & audit</h2></div></div>
    <section className="admin-settings-grid admin-settings-grid-two">
      <Link href="/admin/knowledge" className="admin-settings-card admin-settings-card-link"><div className="admin-settings-card-icon"><BookOpen size={19}/></div><span className="admin-kicker">AI REFERENCE LIBRARY</span><h3>Knowledge base</h3><p>Maintain approved facts about services, delivery process, FAQs and policies for the AI assistant.</p><span className="admin-settings-action">Manage knowledge <ArrowUpRight size={15}/></span></Link>
      <Link href="/admin/activity" className="admin-settings-card admin-settings-card-link"><div className="admin-settings-card-icon"><Activity size={19}/></div><span className="admin-kicker">SECURITY & ACCOUNTABILITY</span><h3>Activity log</h3><p>Review recorded workspace actions and changes made by authorised staff.</p><span className="admin-settings-action">View activity <ArrowUpRight size={15}/></span></Link>
    </section>
    <p className="admin-dashboard-note">This page reports whether required server configuration is present; it does not expose secret values or guarantee that third-party services have passed a live connection test.</p>
  </div>;
}
