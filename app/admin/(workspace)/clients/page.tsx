import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { inviteClientAccount, updateClientAccount } from "@/app/admin/actions";

export const metadata = { title: "Client accounts" };

export default async function ClientAccountsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const claims = auth?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  if (authError || !claims || !["owner", "admin"].includes(String(metadata?.role || ""))) redirect("/admin");
  const { data: clients, error } = await supabase.from("client_profiles")
    .select("user_id,display_name,company_name,phone,status,created_at,updated_at")
    .order("created_at", { ascending: false }).limit(250);
  const rows = clients || [];
  const pending = rows.filter(client => client.status === "pending").length;
  const active = rows.filter(client => client.status === "active").length;
  const suspended = rows.filter(client => client.status === "suspended").length;
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">CLIENT RELATIONSHIPS</span><h1>Client accounts<span>.</span></h1><p>Review onboarding requests, activate approved clients and manage portal access.</p></div><span className="admin-count">{rows.length} accounts</span></div>
    <section className="admin-panel admin-client-invite-panel"><div className="admin-panel-heading"><div><span className="admin-kicker">NEW CLIENT</span><h2>Invite a client</h2><p>Send a secure portal invitation. New accounts remain pending until approved.</p></div></div><form action={inviteClientAccount} className="admin-client-account-form admin-client-invite-form"><label>Client name<input name="displayName" required minLength={2} maxLength={120} placeholder="Full name"/></label><label>Client email<input name="email" type="email" required maxLength={254} placeholder="name@company.com"/></label><label>Company<input name="companyName" maxLength={160} placeholder="Company name (optional)"/></label><label>Phone<input name="phone" maxLength={40} placeholder="Phone (optional)"/></label><button type="submit">Send client invitation</button></form><p className="admin-dashboard-note">Invitation delivery depends on Supabase Auth email/SMTP configuration. The invitation is sent by Supabase; this website does not independently deliver the email.</p></section>\n    <div className="admin-client-account-metrics"><article><span>AWAITING REVIEW</span><strong>{pending}</strong></article><article><span>ACTIVE PORTAL ACCESS</span><strong>{active}</strong></article><article><span>SUSPENDED</span><strong>{suspended}</strong></article></div>
    <section className="admin-panel">
      {error ? <div className="admin-empty"><strong>Client accounts could not be loaded.</strong><p>{error.message}</p></div> : rows.length ? <div className="admin-client-account-list">{rows.map(client => <article className="admin-client-account" key={client.user_id}>
        <div className="admin-client-account-heading"><div><span className="admin-kicker">{client.company_name || "INDIVIDUAL CLIENT"}</span><h2>{client.display_name}</h2><small>{client.user_id}</small></div><span className={"admin-status client-account-status "+client.status}>{client.status}</span></div>
        <form action={updateClientAccount} className="admin-client-account-form">
          <input type="hidden" name="userId" value={client.user_id}/>
          <label>Client name<input name="displayName" required minLength={2} maxLength={120} defaultValue={client.display_name}/></label>
          <label>Company<input name="companyName" maxLength={160} defaultValue={client.company_name || ""}/></label>
          <label>Phone<input name="phone" maxLength={40} defaultValue={client.phone || ""}/></label>
          <label>Portal access<select name="status" defaultValue={client.status}><option value="pending">Pending approval</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
          <div className="admin-client-account-meta"><span>Created {new Date(client.created_at).toLocaleDateString()}</span><span>Updated {new Date(client.updated_at).toLocaleDateString()}</span></div>
          <button type="submit">Save client account</button>
        </form>
      </article>)}</div> : <div className="admin-empty"><strong>No client profiles yet.</strong><p>Client profiles will appear here after an account is registered or created by the Aderova team.</p></div>}
    </section>
    <p className="admin-dashboard-note">Activating an account grants the client portal role. Suspending an account removes that client role. This page does not create authentication users or send invitations; those require a separate verified invite workflow.</p>
  </div>;
}