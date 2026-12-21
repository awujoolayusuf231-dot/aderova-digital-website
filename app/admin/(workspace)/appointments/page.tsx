import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Appointments" };

export default async function AppointmentsPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("appointments").select("id,title,starts_at,ends_at,timezone,meeting_url,notes,status,lead:leads(full_name,email,company)").order("starts_at", { ascending: true }).limit(100);
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">MEETINGS & CONSULTATIONS</span><h1>Appointments<span>.</span></h1><p>Keep upcoming client calls and consultations organised.</p></div><span className="admin-count">{data?.length ?? 0} records</span></div>
    <section className="admin-panel">{error ? <div className="admin-empty"><strong>Appointments could not be loaded.</strong><p>{error.message}</p></div> : data?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>MEETING</th><th>CLIENT</th><th>START</th><th>END</th><th>STATUS</th><th>LOCATION</th></tr></thead><tbody>{data.map((item)=>{const lead=Array.isArray(item.lead)?item.lead[0]:item.lead;return <tr key={item.id}><td><strong>{item.title}</strong><small>{item.notes || ""}</small></td><td>{lead?.full_name || "Unlinked client"}<small>{lead?.email || ""}</small></td><td>{new Date(item.starts_at).toLocaleString()}<small>{item.timezone || "Timezone not specified"}</small></td><td>{item.ends_at ? new Date(item.ends_at).toLocaleTimeString() : "—"}</td><td><span className="admin-status">{item.status}</span></td><td>{item.meeting_url ? <a href={item.meeting_url} target="_blank" rel="noreferrer">Join meeting ↗</a> : "To be confirmed"}</td></tr>})}</tbody></table></div> : <div className="admin-empty"><strong>No appointments scheduled.</strong><p>Confirmed consultations and meetings will appear here.</p></div>}</section>
  </div>;
}