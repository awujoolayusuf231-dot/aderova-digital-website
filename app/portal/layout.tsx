import { redirect } from "next/navigation";
import Link from "next/link";
import { AderovaLogo } from "@/components/aderova-logo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NotificationCenter } from "@/components/notification-center";
import "./portal.css";

export const metadata = { title: "Client portal" };

export default async function ClientPortalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const claims = authData?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  if (authError || !claims || metadata?.role !== "client") redirect("/client/login");
  const userId = String(claims.sub || "");
  const [{ data: profile, error }, { data: notifications }] = await Promise.all([
    supabase.from("client_profiles").select("display_name,company_name,status").eq("user_id", userId).maybeSingle(),
    supabase.from("user_notifications").select("id,type,title,body,href,read_at,created_at").eq("recipient_user_id", userId).order("created_at", { ascending: false }).limit(6)
  ]);
  if (error || !profile || profile.status !== "active") redirect("/client/login?error=access-pending");
  return <div className="client-portal-shell">
    <header className="client-portal-header"><Link href="/"><AderovaLogo /></Link><div className="client-portal-user"><span>{profile.display_name}</span><small>{profile.company_name || "Client account"}</small></div></header>
    <main className="client-portal-main"><NotificationCenter notifications={notifications || []} compact />{children}</main>
    <footer className="client-portal-footer">Aderova Digital · Private client workspace</footer>
  </div>;
}