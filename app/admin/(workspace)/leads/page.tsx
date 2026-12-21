import { updateLead } from "@/app/admin/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Leads & enquiries" };

const statuses = ["new", "contacted", "qualified", "proposal_sent", "won", "lost", "archived"];
const priorities = ["low", "normal", "high", "urgent"];

function label(value: string) {
  return value.replaceAll("_", " ");
}

export default async function AdminLeadsPage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: leads, error }, { data: staff }, { data: claimsData }] = await Promise.all([
    supabase.from("leads").select("id,full_name,email,phone,company,website,country,service_interest,budget_range,message,status,priority,assigned_to,next_follow_up_date,source,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("staff_members").select("user_id,display_name,role").eq("is_active", true).order("display_name"),
    supabase.auth.getClaims()
  ]);
  const claims = claimsData?.claims as Record<string, unknown> | undefined;
  const appMetadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const canManage = ["owner", "admin", "sales"].includes(String(appMetadata?.role || ""));

  return (
    <div className="admin-page">
      <div className="admin-page-heading"><div><span className="admin-kicker">SALES PIPELINE</span><h1>Leads<span>.</span></h1><p>Review enquiries, move opportunities through the pipeline and record follow-up context.</p></div><span className="admin-count">{leads?.length ?? 0} recent records</span></div>
      <section className="admin-panel">
        {error ? <div className="admin-empty"><strong>Could not load leads.</strong><p>{error.message}</p></div> : leads?.length ? (
          <div className="admin-table-wrap"><table className="admin-table admin-leads-table"><thead><tr><th>PROSPECT</th><th>SERVICE / BUDGET</th><th>MESSAGE</th><th>PIPELINE MANAGEMENT</th><th>DATE</th></tr></thead><tbody>{leads.map((lead) => (
            <tr key={lead.id}>
              <td><strong>{lead.full_name}</strong><small><a href={"mailto:"+lead.email}>{lead.email}</a></small><small>{lead.company || "Business not provided"}</small><small>{[lead.phone,lead.country].filter(Boolean).join(" · ") || "No phone or country"}</small>{lead.website ? <small><a href={lead.website} target="_blank" rel="noreferrer">Business website ↗</a></small> : null}</td>
              <td>{lead.service_interest?.join(", ") || "Not specified"}<small>{lead.budget_range || "Budget not provided"}</small></td>
              <td className="admin-message-cell">{lead.message || "—"}</td>
              <td className="admin-lead-controls">
                {canManage ? <form action={updateLead} className="admin-lead-form">
                  <input type="hidden" name="leadId" value={lead.id} />
                  <label>Status<select name="status" defaultValue={lead.status}>{statuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
                  <label>Priority<select name="priority" defaultValue={lead.priority}>{priorities.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
                  <label>Assigned to<select name="assignedTo" defaultValue={lead.assigned_to || "unassigned"}><option value="unassigned">Unassigned</option>{(staff || []).map((member) => <option key={member.user_id} value={member.user_id}>{member.display_name} · {member.role}</option>)}</select></label>
                  <label>Next follow-up date<input type="date" name="nextFollowUpDate" min={new Date().toISOString().slice(0, 10)} defaultValue={lead.next_follow_up_date || ""} /></label>
                  <label>Follow-up note <textarea name="note" rows={2} maxLength={1000} placeholder="Optional internal note (max 1,000 characters)" /></label>
                  <button type="submit" className="admin-lead-save">Save changes</button>
                </form> : <><span className="admin-status">{label(lead.status)}</span><small>{lead.priority} priority</small></>}
              </td>
              <td>{new Date(lead.created_at).toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}{lead.next_follow_up_date ? <small>Follow up: {new Date(`${lead.next_follow_up_date}T12:00:00`).toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}</small> : null}</td>
            </tr>
          ))}</tbody></table></div>
        ) : <div className="admin-empty"><strong>No enquiries yet.</strong><p>When a visitor submits the website enquiry form, their details will be listed here.</p></div>}
      </section>
      <p className="admin-dashboard-note">Changes are permission-checked on the server and written with an audit entry. Editors and support users have read-only access.</p>
    </div>
  );
}
