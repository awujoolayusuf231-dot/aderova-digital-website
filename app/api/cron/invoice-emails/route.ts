import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createInvoicePdf } from "@/lib/invoice-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.LEADS_FROM_EMAIL;
  if (!url || !key || !resendKey || !from) return NextResponse.json({ error: "Invoice email delivery is not configured." }, { status: 503 });
  const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: pending, error } = await supabase.from("invoice_delivery_outbox")
    .select("id,invoice_id,recipient,attempts").eq("status", "pending")
    .lte("next_attempt_at", new Date().toISOString()).order("created_at", { ascending: true }).limit(10);
  if (error) return NextResponse.json({ error: "Could not read invoice email queue." }, { status: 500 });
  let sent = 0, deferred = 0;
  for (const item of pending || []) {
    const { data: claimed } = await supabase.from("invoice_delivery_outbox").update({ status: "processing" })
      .eq("id", item.id).eq("status", "pending").select("id").maybeSingle();
    if (!claimed) continue;
    try {
      const { data: invoice, error: invoiceError } = await supabase.from("client_invoices")
        .select("id,invoice_number,title,description,currency,subtotal,tax_amount,total_amount,amount_paid,status,issue_date,due_date,client:client_profiles(display_name,company_name)")
        .eq("id", item.invoice_id).maybeSingle();
      if (invoiceError || !invoice || !["sent", "partially_paid", "paid", "overdue"].includes(invoice.status)) throw new Error("Issued invoice could not be loaded.");
      const { data: payments } = await supabase.from("invoice_payment_transactions")
        .select("amount,payment_method,payment_reference,created_at").eq("invoice_id", invoice.id).order("created_at", { ascending: true });
      const client = Array.isArray(invoice.client) ? invoice.client[0] : invoice.client;
      const pdf = createInvoicePdf({ ...invoice, client, payments: payments || [] });
      let binary = ""; for (const byte of pdf) binary += String.fromCharCode(byte);
      const attachment = btoa(binary);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [item.recipient], subject: "Invoice " + invoice.invoice_number + " from Aderova Digital",
          text: "Hello " + (client?.display_name || "there") + ",\n\nPlease find your invoice attached. You can also access it securely from your Aderova client portal.\n\nThank you,\nAderova Digital",
          attachments: [{ filename: invoice.invoice_number + ".pdf", content: attachment }] }), cache: "no-store"
      });
      const provider = await response.json().catch(() => ({})) as { id?: string; message?: string };
      if (!response.ok) throw new Error((provider.message || "Email provider rejected the request.").slice(0, 500));
      await supabase.from("invoice_delivery_outbox").update({ status: "sent", attempts: item.attempts + 1, sent_at: new Date().toISOString(), last_error: null }).eq("id", item.id);
      sent++;
    } catch (err) {
      const attempts = item.attempts + 1, terminal = attempts >= 8;
      await supabase.from("invoice_delivery_outbox").update({
        status: terminal ? "failed" : "pending", attempts,
        next_attempt_at: new Date(Date.now() + Math.min(5 * 2 ** (attempts - 1), 360) * 60_000).toISOString(),
        last_error: (err instanceof Error ? err.message : "Invoice email delivery failed.").slice(0, 500)
      }).eq("id", item.id);
      deferred++;
    }
  }
  return NextResponse.json({ processed: pending?.length || 0, sent, deferred });
}
