import Link from "next/link";
import { Suspense } from "react";
import { AderovaLogo } from "@/components/aderova-logo";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata = { title: "Owner sign in" };

export default function AdminLoginPage() {
  return (
    <section className="admin-auth-page">
      <div className="admin-auth-top"><Link href="/"><AderovaLogo /></Link><span>SECURE PLATFORM ACCESS</span></div>
      <div className="admin-auth-card">
        <span className="admin-kicker">ADEROVA DIGITAL / CONTROL CENTRE</span>
        <h1>Welcome back.</h1>
        <p>Sign in to manage enquiries, client conversations and your agency operations.</p>
        <Suspense fallback={<p className="admin-muted">Preparing secure sign-in…</p>}>
          <AdminLoginForm />
        </Suspense>
        <div className="admin-auth-foot">Access is restricted to approved Aderova Digital team accounts.</div>
      </div>
      <Link className="admin-back-link" href="/">← Back to public website</Link>
    </section>
  );
}