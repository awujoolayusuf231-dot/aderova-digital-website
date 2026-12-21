import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays, FileText, Inbox, MessageSquare, Users } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

type PulseSummary = {
  source?: string;
  window?: { from: string; to: string; days: number };
  metrics?: {
    activeClients: number;
    activeCampaigns: number;
    campaignDaysWithMetrics: number;
    leads: number;
    qualifiedLeads: number;
    wonLeads: number;
    paidOrders: number;
    paidOrderValueByCurrency: Record<string, number>;
    campaignSpendByCurrency: Record<string, number>;
  };
  updatedAt?: string;
};

const number = (value: number | undefined) => new Intl.NumberFormat("en").format(value || 0);
const money = (values: Record<string, number> | undefined) => Object.entries(values || {}).map(([currency, amount]) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount)).join(" · ") || "No recorded value";

export default async function AdminDashboardPage() {
  const supabase = await createSupabaseServerClient();
  const [leads, conversations, proposals, appointments, staff, latest, followUps, pulseResponse] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }),
    supabase.from("conversations").select("id", { count: "exact", head: true }),
    supabase.from("proposals").select("id", { count: "exact", head: true }),
    supabase.from("appointments").select("id", { count: "exact", head: true }),
    supabase.from("staff_members").select("user_id", { count: "exact", head: true }),
    supabase.from("leads").select("id,full_name,email,phone,company,status,service_interest,created_at").order("created_at", { ascending: false }).limit(6),
    supabase.from("leads").select("id,full_name,email,phone,company,status,next_follow_up_date,assigned_to").not("next_follow_up_date", "is", null).order("next_follow_up_date", { ascending: true }).limit(8),
    process.env.ADEROVA_PULSE_METRICS_URL && process.env.ADEROVA_PULSE_METRICS_TOKEN ? fetch(process.env.ADEROVA_PULSE_METRICS_URL, { headers: { "x-aderova-site-token": process.env.ADEROVA_PULSE_METRICS_TOKEN, Origin: "https://aderova.online", Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(14000) }).catch(() => null) : Promise.resolve(null)
  ]);

  let pulse: PulseSummary | null = null;
  if (pulseResponse?.ok) {
    try { pulse = await pulseResponse.json() as PulseSummary; } catch { pulse = null; }
  }

  const metrics = [
    { label: "Website enquiries", value: leads.count, icon: Inbox, href: "/admin/leads", note: "Aderova Digital website leads" },
    { label: "Conversations", value: conversations.count, icon: MessageSquare, href: "/admin/conversations", note: "Website and client communication" },
    { label: "Proposals", value: proposals.count, icon: FileText, href: "/admin/proposals", note: "Prepared client offers" },
    { label: "Appointments", value: appointments.count, icon: CalendarDays, href: "/admin/appointments", note: "Consultations and meetings" },
    { label: "Team members", value: staff.count, icon: Users, href: "/admin/team", note: "Approved platform access" }
  ];
  const p = pulse?.metrics;

  return (
    <div className="admin-page">
      <div className="admin-page-heading"><div><span className="admin-kicker">YOUR BUSINESS AT A GLANCE</span><h1>Overview<span>.</span></h1><p>Monitor your website pipeline alongside agency-wide performance from Aderova Pulse.</p></div><Link href="/admin/leads" className="admin-primary-link">View website enquiries <ArrowUpRight size={16} /></Link></div>
      <div className="admin-metrics">
        {metrics.map((metric) => { const Icon = metric.icon; return <Link key={metric.label} href={metric.href} className="admin-metric-card"><div className="admin-metric-top"><span>{metric.label}</span><Icon size={18} /></div><strong>{metric.value ?? "—"}</strong><small>{metric.note}</small></Link>; })}
      </div>
      <section className="admin-pulse-panel">
        <div className="admin-pulse-heading"><div><span className="admin-kicker">CONNECTED BUSINESS INTELLIGENCE</span><h2>Aderova Pulse CRM<span>.</span></h2><p>Live aggregate metrics from the separate Pulse workspace. No customer-level records are exposed here.</p></div><a href="https://aderovapulse.vercel.app" target="_blank" rel="noreferrer">Open Pulse CRM <ArrowUpRight size={15}/></a></div>
        {p ? <>
          <div className="admin-pulse-window">LAST 30 DAYS · {pulse?.window?.from} — {pulse?.window?.to}</div>
          <div className="admin-pulse-metrics">
            <article><span>Active clients</span><strong>{number(p.activeClients)}</strong><small>Client workspaces in Pulse</small></article>
            <article><span>Active campaigns</span><strong>{number(p.activeCampaigns)}</strong><small>Currently active</small></article>
            <article><span>CRM leads</span><strong>{number(p.leads)}</strong><small>Created in the last 30 days</small></article>
            <article><span>Qualified leads</span><strong>{number(p.qualifiedLeads)}</strong><small>Qualified or won in the window</small></article>
            <article><span>Paid orders</span><strong>{number(p.paidOrders)}</strong><small>Paid, non-cancelled orders</small></article>
            <article><span>Campaign data days</span><strong>{number(p.campaignDaysWithMetrics)}</strong><small>Recorded daily campaign rows</small></article>
          </div>
          <div className="admin-pulse-financials"><div><span>PAID ORDER VALUE</span><strong>{money(p.paidOrderValueByCurrency)}</strong><small>Net of recorded refunds; grouped by currency</small></div><div><span>CAMPAIGN SPEND</span><strong>{money(p.campaignSpendByCurrency)}</strong><small>Original currency totals; currencies are not combined</small></div></div>
          <p className="admin-pulse-footnote">Source: {pulse?.source || "Aderova Pulse"} · Updated {pulse?.updatedAt ? new Date(pulse.updatedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" }) : "recently"}. Daily campaign data is not necessarily the same as ad-platform live totals.</p>
        </> : <div className="admin-pulse-unavailable"><Activity size={19}/><div><strong>Pulse metrics are not connected yet.</strong><p>Confirm the Pulse Edge Function is deployed and the two server-side integration variables are configured in Vercel Preview.</p></div></div>}
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading"><div><span className="admin-kicker">LATEST ACTIVITY</span><h2>Recent website enquiries</h2></div><Link href="/admin/leads">Open lead manager <ArrowUpRight size={15} /></Link></div>
        {latest.error ? <div className="admin-empty"><strong>Enquiries could not be loaded.</strong><p>Check the Supabase connection and staff access policies.</p></div> : latest.data?.length ? (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>CONTACT</th><th>COMPANY</th><th>SERVICE</th><th>STATUS</th><th>RECEIVED</th></tr></thead><tbody>{latest.data.map((lead) => <tr key={lead.id}><td><strong>{lead.full_name}</strong><small>{lead.email}</small></td><td>{lead.company || "—"}</td><td>{lead.service_interest?.join(", ") || "Not specified"}</td><td><span className="admin-status">{lead.status}</span></td><td>{new Date(lead.created_at).toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}</td></tr>)}</tbody></table></div>
        ) : <div className="admin-empty"><strong>Your website enquiry pipeline starts here.</strong><p>New website enquiries will appear here when visitors submit the contact form.</p><Link href="/contact">Preview the public contact page <ArrowUpRight size={15} /></Link></div>}
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading"><div><span className="admin-kicker">FOLLOW-UP QUEUE</span><h2>Upcoming website follow-ups</h2></div><Link href="/admin/leads">Manage pipeline <ArrowUpRight size={15} /></Link></div>
        {followUps.error ? <div className="admin-empty"><strong>Follow-ups could not be loaded.</strong><p>Check lead follow-up database access.</p></div> : followUps.data?.length ? (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>PROSPECT</th><th>CONTACT</th><th>STATUS</th><th>FOLLOW-UP DATE</th><th></th></tr></thead><tbody>{followUps.data.map((lead) => {
            const due = new Date(`${lead.next_follow_up_date}T12:00:00`);
            const overdue = lead.next_follow_up_date < new Date().toISOString().slice(0, 10);
            return <tr key={lead.id}><td><strong>{lead.full_name}</strong><small>{lead.company || "Business not provided"}</small></td><td><a href={`mailto:${lead.email}`}>{lead.email}</a>{lead.phone ? <small>{lead.phone}</small> : null}</td><td><span className="admin-status">{lead.status}</span></td><td><span className="admin-status">{overdue ? "Overdue · " : ""}{due.toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}</span></td><td><Link href="/admin/leads">Open lead <ArrowUpRight size={14} /></Link></td></tr>;
          })}</tbody></table></div>
        ) : <div className="admin-empty"><strong>No follow-ups scheduled.</strong><p>Set a next follow-up date on a website lead to build your sales action queue.</p></div>}
      </section>
      <p className="admin-dashboard-note">Website enquiry metrics are from the Aderova Digital database. CRM metrics are a separate read-only aggregate feed from Aderova Pulse. Personal customer records remain in their source system.</p>
    </div>
  );
}
