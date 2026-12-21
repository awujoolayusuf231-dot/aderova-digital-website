import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string,unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string,unknown> | undefined;
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">WORKSPACE CONFIGURATION</span><h1>Settings<span>.</span></h1><p>Platform identity and configuration status.</p></div></div>
    <section className="admin-panel"><div className="admin-panel-heading"><div><span className="admin-kicker">ACCOUNT</span><h2>Signed-in identity</h2></div></div><div className="admin-settings-list"><div><span>Email address</span><strong>{typeof claims?.email==="string"?claims.email:"Unavailable"}</strong></div><div><span>Platform role</span><strong>{String(metadata?.role || "Not assigned")}</strong></div><div><span>Supabase project</span><strong>Aderova-Digital-Platform</strong></div><div><span>Public contact email</span><strong>Pending domain email setup</strong></div><div><span>AI assistant</span><strong>Not enabled — awaiting knowledge base and API configuration</strong></div></div></section>
    <p className="admin-dashboard-note">Sensitive settings, API keys, email provider credentials and access policies will be managed through secure server-side configuration. Secrets are never displayed in this dashboard.</p>
  </div>;
}