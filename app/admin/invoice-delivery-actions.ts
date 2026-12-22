"use server";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function approveAndQueueInvoiceEmail(formData: FormData) {
  const invoiceId = String(formData.get("invoiceId") || "").trim();
  const recipient = String(formData.get("recipient") || "").trim().toLowerCase();
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) throw new Error("Invalid invoice reference.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient.length > 254) throw new Error("Enter a valid client email address.");
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const claims = auth?.claims as Record<string, unknown> | undefined;
  const role = String((claims?.app_metadata as Record<string, unknown> | undefined)?.role || "");
  if (authError || !claims?.sub || role !== "owner") throw new Error("Only the platform owner can approve invoice email delivery.");
  const { data: invoice, error } = await supabase.from("client_invoices").select("id,status,invoice_number").eq("id", invoiceId).maybeSingle();
  if (error || !invoice) throw new Error("Invoice could not be found.");
  if (!["sent", "partially_paid", "paid", "overdue"].includes(invoice.status)) throw new Error("Only issued invoices can be emailed.");
  const { data: existing } = await supabase.from("invoice_delivery_outbox").select("id,status").eq("invoice_id", invoiceId).eq("recipient", recipient).in("status", ["pending", "processing", "sent"]).limit(1);
  if (existing?.length) throw new Error("An email to this address is already queued or has been sent.");
  const { error: insertError } = await supabase.from("invoice_delivery_outbox").insert({
    invoice_id: invoiceId, recipient, requested_by: String(claims.sub), status: "pending",
    approved_by: String(claims.sub), approved_at: new Date().toISOString()
  });
  if (insertError) throw new Error(insertError.message || "Invoice email could not be queued.");
  revalidatePath("/admin/invoices");
}
