import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Leads & enquiries" };

export default async function AdminLeadsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: leads, error } = await supabase.from("leads").select("id,full_name,email,phone,company,service_interest,budget_range,message,status,priority,source,created_at").order("created_at", { ascending: false }).limit(100);

  return (
    <div className="admin-page">
      <div className="admin-page-heading"><div><span className="admin-kicker">SALES PIPELINE</span><h1>Leads<span>.</span></h1><p>Review incoming enquiries and understand what each prospect needs.</p></div><span className="admin-count">{leads?.length ?? 0} recent records</span></div>
      <section className="admin-panel">
        {error ? <div className="admin-empty"><strong>Could not load leads.</strong><p>{error.message}</p></div> : leads?.length ? (
          <div className="admin-table-wrap"><table className="admin-table admin-leads-table"><thead><tr><th>PROSPECT</th><th>SERVICE / BUDGET</th><th>MESSAGE</th><th>STATUS</th><th>DATE</th></tr></thead><tbody>{leads.map((lead) => <tr key={lead.id}><td><strong>{lead.full_name}</strong><small>{lead.email}</small><small>{lead.company || lead.phone || "—"}</small></td><td>{lead.service_interest?.join(", ") || "Not specified"}<small>{lead.budget_range || "Budget not provided"}</small></td><td className="admin-message-cell">{lead.message || "—"}</td><td><span className="admin-status">{lead.status}</span><small>{lead.priority} priority</small></td><td>{new Date(lead.created_at).toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}</td></tr>)}</tbody></table></div>
        ) : <div className="admin-empty"><strong>No enquiries yet.</strong><p>When a visitor submits the website enquiry form, their details will be listed here.</p></div>}
      </section>
    </div>
  );
}