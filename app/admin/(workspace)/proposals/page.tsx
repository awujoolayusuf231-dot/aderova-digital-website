import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Proposals" };

export default async function ProposalsPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("proposals").select("id,title,summary,amount,currency,status,valid_until,document_url,created_at,lead:leads(full_name,email,company)").order("created_at", { ascending: false }).limit(100);
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">SALES DOCUMENTS</span><h1>Proposals<span>.</span></h1><p>Review commercial offers prepared for prospective clients.</p></div><span className="admin-count">{data?.length ?? 0} records</span></div>
    <section className="admin-panel">{error ? <div className="admin-empty"><strong>Proposals could not be loaded.</strong><p>{error.message}</p></div> : data?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>PROPOSAL</th><th>CLIENT</th><th>VALUE</th><th>STATUS</th><th>VALID UNTIL</th><th>DOCUMENT</th></tr></thead><tbody>{data.map((item)=>{const lead=Array.isArray(item.lead)?item.lead[0]:item.lead;return <tr key={item.id}><td><strong>{item.title}</strong><small>{item.summary || "No summary"}</small></td><td>{lead?.full_name || "Unlinked lead"}<small>{lead?.company || lead?.email || ""}</small></td><td>{item.amount === null ? "Not set" : new Intl.NumberFormat("en",{style:"currency",currency:(item.currency || "USD").trim()}).format(Number(item.amount))}</td><td><span className="admin-status">{item.status}</span></td><td>{item.valid_until ? new Date(item.valid_until).toLocaleDateString() : "—"}</td><td>{item.document_url ? <a href={item.document_url} target="_blank" rel="noreferrer">Open document ↗</a> : "—"}</td></tr>})}</tbody></table></div> : <div className="admin-empty"><strong>No proposals created.</strong><p>Client proposals will be listed here when your sales workflow begins generating them.</p></div>}</section>
  </div>;
}