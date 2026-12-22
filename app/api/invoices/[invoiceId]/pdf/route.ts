import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createInvoicePdf } from "@/lib/invoice-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) return NextResponse.json({ error: "Invalid invoice reference." }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const claims = auth?.claims as Record<string, unknown> | undefined;
  if (authError || !claims?.sub) return NextResponse.json({ error: "Sign in to access this invoice." }, { status: 401 });
  const role = String((claims.app_metadata as Record<string, unknown> | undefined)?.role || "");
  const { data: invoice, error } = await supabase.from("client_invoices")
    .select("id,client_user_id,invoice_number,title,description,currency,subtotal,tax_amount,total_amount,amount_paid,status,issue_date,due_date,client:client_profiles(display_name,company_name)")
    .eq("id", invoiceId).neq("status", "draft").maybeSingle();
  if (error || !invoice) return NextResponse.json({ error: "Invoice not found or access denied." }, { status: 404 });
  if (!["owner", "admin", "sales", "support"].includes(role) && invoice.client_user_id !== claims.sub) {
    return NextResponse.json({ error: "You cannot access this invoice." }, { status: 403 });
  }
  const { data: payments } = await supabase.from("invoice_payment_transactions")
    .select("amount,payment_method,payment_reference,created_at").eq("invoice_id", invoiceId).order("created_at", { ascending: true });
  const client = Array.isArray(invoice.client) ? invoice.client[0] : invoice.client;
  const pdf = createInvoicePdf({ ...invoice, client, payments: payments || [] });
  const body = new ArrayBuffer(pdf.byteLength);
  new Uint8Array(body).set(pdf);
  return new NextResponse(body, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="' + invoice.invoice_number.replace(/[^a-zA-Z0-9_-]/g, "-") + '.pdf"',
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff"
  }});
}
