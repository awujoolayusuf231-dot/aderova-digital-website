import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Team & access" };

export default async function TeamPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("staff_members").select("user_id,display_name,role,is_active,created_at").order("created_at",{ascending:true});
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">PLATFORM PERMISSIONS</span><h1>Team & access<span>.</span></h1><p>Review who has approved access to the Aderova workspace.</p></div><span className="admin-count">{data?.length ?? 0} members</span></div>
    <section className="admin-panel">{error ? <div className="admin-empty"><strong>Team records could not be loaded.</strong><p>{error.message}</p></div> : data?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>TEAM MEMBER</th><th>ROLE</th><th>ACCESS</th><th>ADDED</th></tr></thead><tbody>{data.map((item)=><tr key={item.user_id}><td><strong>{item.display_name || "Team member"}</strong><small>{item.user_id}</small></td><td><span className="admin-status">{item.role}</span></td><td>{item.is_active ? "Active" : "Disabled"}</td><td>{new Date(item.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No team members registered.</strong><p>The owner account will appear here after it has been created and its email verified.</p></div>}</section>
    <p className="admin-dashboard-note">Team changes are intentionally read-only in this phase. Role changes will be implemented through a separately audited owner-only workflow.</p>
  </div>;
}