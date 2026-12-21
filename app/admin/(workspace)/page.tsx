import Link from "next/link";
import { ArrowUpRight, CalendarDays, FileText, Inbox, MessageSquare, Users } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const supabase = await createSupabaseServerClient();
  const [leads, conversations, proposals, appointments, staff, latest] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }),
    supabase.from("conversations").select("id", { count: "exact", head: true }),
    supabase.from("proposals").select("id", { count: "exact", head: true }),
    supabase.from("appointments").select("id", { count: "exact", head: true }),
    supabase.from("staff_members").select("user_id", { count: "exact", head: true }),
    supabase.from("leads").select("id,full_name,email,company,status,service_interest,created_at").order("created_at", { ascending: false }).limit(6)
  ]);

  const metrics = [
    { label: "Total enquiries", value: leads.count, icon: Inbox, href: "/admin/leads", note: "Website and sales leads" },
    { label: "Conversations", value: conversations.count, icon: MessageSquare, href: "/admin/conversations", note: "Client communication" },
    { label: "Proposals", value: proposals.count, icon: FileText, href: "/admin/proposals", note: "Prepared client offers" },
    { label: "Appointments", value: appointments.count, icon: CalendarDays, href: "/admin/appointments", note: "Consultations and meetings" },
    { label: "Team members", value: staff.count, icon: Users, href: "/admin/team", note: "Approved platform access" }
  ];

  return (
    <div className="admin-page">
      <div className="admin-page-heading"><div><span className="admin-kicker">YOUR BUSINESS AT A GLANCE</span><h1>Overview<span>.</span></h1><p>Monitor enquiries and move promising conversations towards signed work.</p></div><Link href="/admin/leads" className="admin-primary-link">View all enquiries <ArrowUpRight size={16} /></Link></div>
      <div className="admin-metrics">
        {metrics.map((metric) => { const Icon = metric.icon; return <Link key={metric.label} href={metric.href} className="admin-metric-card"><div className="admin-metric-top"><span>{metric.label}</span><Icon size={18} /></div><strong>{metric.value ?? "—"}</strong><small>{metric.note}</small></Link>; })}
      </div>
      <section className="admin-panel">
        <div className="admin-panel-heading"><div><span className="admin-kicker">LATEST ACTIVITY</span><h2>Recent enquiries</h2></div><Link href="/admin/leads">Open lead manager <ArrowUpRight size={15} /></Link></div>
        {latest.error ? <div className="admin-empty"><strong>Enquiries could not be loaded.</strong><p>Check the Supabase connection and staff access policies.</p></div> : latest.data?.length ? (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>CONTACT</th><th>COMPANY</th><th>SERVICE</th><th>STATUS</th><th>RECEIVED</th></tr></thead><tbody>{latest.data.map((lead) => <tr key={lead.id}><td><strong>{lead.full_name}</strong><small>{lead.email}</small></td><td>{lead.company || "—"}</td><td>{lead.service_interest?.join(", ") || "Not specified"}</td><td><span className="admin-status">{lead.status}</span></td><td>{new Date(lead.created_at).toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}</td></tr>)}</tbody></table></div>
        ) : <div className="admin-empty"><strong>Your enquiry pipeline starts here.</strong><p>New website enquiries will appear here once the public form is configured and tested.</p><Link href="/contact">Preview the public contact page <ArrowUpRight size={15} /></Link></div>}
      </section>
      <p className="admin-dashboard-note">Live figures are read from the Aderova Digital platform database. Empty states are shown until real records arrive; no sample business data is fabricated.</p>
    </div>
  );
}