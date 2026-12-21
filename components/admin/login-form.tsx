"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, LockKeyhole } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const [email, setEmail] = useState("aderovapulse@gmail.com");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const searchParams = useSearchParams();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;
      const next = searchParams.get("next");
      const safeNext = next?.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: origin + "/auth/callback?next=" + encodeURIComponent(safeNext)
        }
      });
      if (authError) throw authError;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not send your secure sign-in link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="admin-login-form">
      <label htmlFor="admin-email">Owner email</label>
      <input id="admin-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
      <button type="submit" disabled={busy}>
        {busy ? "Sending secure link…" : "Send secure sign-in link"}
        <ArrowRight size={17} />
      </button>
      {sent && <p className="admin-success"><CheckCircle2 size={17} /> If this email belongs to an existing platform account, a secure sign-in link has been sent. Check your inbox.</p>}
      {error && <p className="admin-error">{error}</p>}
      <p className="admin-form-note"><LockKeyhole size={14} /> Passwordless sign-in. New accounts cannot be created from this screen.</p>
    </form>
  );
}