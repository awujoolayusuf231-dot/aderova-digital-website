import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { AderovaLogo } from "@/components/aderova-logo";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata = { title: "Owner sign in" };

export default function AdminLoginPage() {
  return (
    <section className="admin-auth-page">
      <div className="admin-auth-shell">
        <aside className="admin-auth-aside">
          <div className="admin-auth-brand"><Link href="/"><AderovaLogo light /></Link><span><LockKeyhole size={13}/> PRIVATE WORKSPACE</span></div>
          <div className="admin-auth-message">
            <span className="admin-auth-overline"><i/> ADEROVA DIGITAL / CONTROL CENTRE</span>
            <h1>Good work<br/>starts with <em>clarity.</em></h1>
            <p>Your central space for managing enquiries, client relationships and the work that moves businesses forward.</p>
            <div className="admin-auth-feature"><span><ShieldCheck size={19}/></span><div><strong>Protected access</strong><small>Only approved Aderova team members can enter.</small></div></div>
            <div className="admin-auth-orbit" aria-hidden="true"><span>A.</span><i/><b/></div>
          </div>
          <div className="admin-auth-aside-foot"><span>STRATEGY · DESIGN · TECHNOLOGY · GROWTH</span><span>© {new Date().getFullYear()} ADEROVA DIGITAL</span></div>
        </aside>
        <div className="admin-auth-main">
          <div className="admin-auth-mobile-brand"><Link href="/"><AderovaLogo /></Link><span>SECURE PLATFORM ACCESS</span></div>
          <div className="admin-auth-card">
            <div className="admin-auth-card-icon"><Sparkles size={19}/></div>
            <span className="admin-kicker">WELCOME TO YOUR WORKSPACE</span>
            <h2>Welcome back.</h2>
            <p className="admin-auth-intro">Sign in to continue to your agency control centre.</p>
            <Suspense fallback={<p className="admin-muted">Preparing secure sign-in…</p>}>
              <AdminLoginForm />
            </Suspense>
            <div className="admin-auth-foot"><ShieldCheck size={15}/> Your session is protected. Access is limited to authorised team accounts.</div>
          </div>
          <Link className="admin-back-link" href="/"> <ArrowUpRight size={14}/> Back to public website</Link>
        </div>
      </div>
    </section>
  );
}