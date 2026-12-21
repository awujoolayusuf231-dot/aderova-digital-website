import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Activity log" };

export default async function ActivityPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("activity_logs").select("id,actor_user_id,action,entity_type,entity_id,details,created_at").order("created_at",{ascending:false}).limit(100);
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">AUDIT TRAIL</span><h1>Activity log<span>.</span></h1><p>Review recorded actions across the management platform.</p></div><span className="admin-count">{data?.length ?? 0} recent events</span></div>
    <section className="admin-panel">{error ? <div className="admin-empty"><strong>Activity records could not be loaded.</strong><p>{error.message}</p></div> : data?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>ACTION</th><th>RECORD</th><th>ACTOR</th><th>DETAILS</th><th>TIME</th></tr></thead><tbody>{data.map((item)=><tr key={item.id}><td><strong>{item.action}</strong></td><td>{item.entity_type || "—"}<small>{item.entity_id || ""}</small></td><td>{item.actor_user_id || "System"}</td><td className="admin-message-cell">{item.details ? JSON.stringify(item.details) : "—"}</td><td>{new Date(item.created_at).toLocaleString()}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No activity recorded yet.</strong><p>Audited platform actions will appear here as staff workflows are used.</p></div>}</section>
  </div>;
}