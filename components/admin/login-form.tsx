"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, LockKeyhole, Mail } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const [email, setEmail] = useState("aderovapulse@gmail.com");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "link">("password");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeNext = (() => {
        const next = searchParams.get("next");
        return next?.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
      })();

      if (mode === "password") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password
        });
        if (authError) throw authError;
        router.replace(safeNext);
        router.refresh();
      } else {
        const origin = window.location.origin;
        const { error: authError } = await supabase.auth.signInWithOtp({
          email: email.trim().toLowerCase(),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: origin + "/auth/callback?next=" + encodeURIComponent(safeNext)
          }
        });
        if (authError) throw authError;
        setSent(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not sign you in. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="admin-login-form">
      <div className="admin-login-modes" role="group" aria-label="Sign-in method">
        <button type="button" className={mode === "password" ? "is-active" : ""} onClick={() => { setMode("password"); setError(""); setSent(false); }}>Password</button>
        <button type="button" className={mode === "link" ? "is-active" : ""} onClick={() => { setMode("link"); setError(""); setSent(false); }}>Email sign-in link</button>
      </div>
      <label htmlFor="admin-email">Owner email</label>
      <input id="admin-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
      {mode === "password" ? <>
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
      </> : null}
      <button type="submit" disabled={busy}>
        {busy ? (mode === "password" ? "Signing in…" : "Sending secure link…") : (mode === "password" ? "Sign in to admin" : "Send secure sign-in link")}
        {mode === "password" ? <ArrowRight size={17} /> : <Mail size={17} />}
      </button>
      {sent && <p className="admin-success"><CheckCircle2 size={17} /> If this email belongs to an existing platform account, a secure sign-in link has been sent. Check your inbox.</p>}
      {error && <p className="admin-error">{error}</p>}
      <p className="admin-form-note"><LockKeyhole size={14} /> Restricted to approved Aderova team accounts. Client accounts cannot access the admin workspace.</p>
    </form>
  );
}
