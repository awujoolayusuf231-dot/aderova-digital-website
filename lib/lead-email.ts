type OutboxEmail = {
  id: string;
  recipient: string;
  reply_to: string | null;
  subject: string;
  text_body: string;
  attempts: number;
};

type SupabaseUpdateQuery = {
  eq: (column: string, value: string) => PromiseLike<unknown>;
};

type SupabaseAdmin = {
  from: (table: string) => {
    update: (values: Record<string, string | number | null>) => SupabaseUpdateQuery;
  };
};

export async function deliverLeadEmail(supabase: SupabaseAdmin, email: OutboxEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.LEADS_FROM_EMAIL;
  if (!apiKey || !from) return { sent: false, deferred: true as const, error: "Email delivery is not configured." };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email.recipient],
        ...(email.reply_to ? { reply_to: email.reply_to } : {}),
        subject: email.subject,
        text: email.text_body
      }),
      cache: "no-store"
    });
    const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
    if (!response.ok) {
      const message = (result.message || "Email provider rejected the request.").slice(0, 500);
      const attempts = email.attempts + 1;
      const terminal = attempts >= 8;
      await supabase.from("lead_email_outbox").update({
        status: terminal ? "failed" : "pending",
        attempts,
        next_attempt_at: new Date(Date.now() + Math.min(5 * 2 ** (attempts - 1), 360) * 60_000).toISOString(),
        last_error: message
      }).eq("id", email.id);
      return { sent: false, deferred: !terminal, error: message };
    }
    await supabase.from("lead_email_outbox").update({
      status: "sent", attempts: email.attempts + 1, provider_message_id: result.id || null,
      last_error: null, sent_at: new Date().toISOString()
    }).eq("id", email.id);
    return { sent: true, deferred: false as const };
  } catch {
    const attempts = email.attempts + 1;
    const terminal = attempts >= 8;
    await supabase.from("lead_email_outbox").update({
      status: terminal ? "failed" : "pending",
      attempts,
      next_attempt_at: new Date(Date.now() + Math.min(5 * 2 ** (attempts - 1), 360) * 60_000).toISOString(),
      last_error: "Network error while contacting the email provider."
    }).eq("id", email.id);
    return { sent: false, deferred: !terminal, error: "Email provider could not be reached." };
  }
}
