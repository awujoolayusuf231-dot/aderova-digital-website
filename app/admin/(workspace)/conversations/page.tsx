import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Conversations" };

export default async function ConversationsPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("conversations").select("id,channel,subject,status,visitor_name,visitor_email,ai_enabled,last_message_at,created_at,lead_id").order("last_message_at", { ascending: false, nullsFirst: false }).limit(100);
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">CLIENT COMMUNICATION</span><h1>Conversations<span>.</span></h1><p>Keep track of enquiries and conversations across your channels.</p></div><span className="admin-count">{data?.length ?? 0} recent records</span></div>
    <section className="admin-panel">{error ? <div className="admin-empty"><strong>Conversations could not be loaded.</strong><p>{error.message}</p></div> : data?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>CONTACT</th><th>SUBJECT</th><th>CHANNEL</th><th>STATUS</th><th>AI ASSIST</th><th>LAST MESSAGE</th></tr></thead><tbody>{data.map((item)=><tr key={item.id}><td><strong>{item.visitor_name || "Website visitor"}</strong><small>{item.visitor_email || "No email provided"}</small></td><td>{item.subject || "General enquiry"}</td><td>{item.channel}</td><td><span className="admin-status">{item.status}</span></td><td>{item.ai_enabled ? "Enabled" : "Human managed"}</td><td>{item.last_message_at ? new Date(item.last_message_at).toLocaleString() : "—"}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No conversations yet.</strong><p>Visitor conversations will appear here when the messaging assistant is connected.</p></div>}</section>
  </div>;
}