type InvoicePdfData = {
  invoice_number: string; title: string; description: string | null; currency: string;
  subtotal: number | string; tax_amount: number | string; total_amount: number | string;
  amount_paid: number | string; status: string; issue_date: string; due_date: string | null;
  client?: { display_name?: string | null; company_name?: string | null } | null;
  payments?: { amount: number | string; payment_method: string; payment_reference?: string | null; created_at: string }[];
};

function clean(value: unknown) {
  return String(value ?? "").normalize("NFKD").replace(/[^\x20-\x7E]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
function wrap(value: string, width = 88) {
  const words = clean(value).split(/\s+/); const lines: string[] = []; let line = "";
  for (const word of words) { if ((line + " " + word).trim().length > width && line) { lines.push(line); line = word; } else line = (line + " " + word).trim(); }
  if (line) lines.push(line); return lines;
}
export function createInvoicePdf(invoice: InvoicePdfData): Uint8Array {
  const currency = clean(invoice.currency);
  const fmt = (v: number | string) => Number(v).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rows: string[] = [
    "ADEROVA DIGITAL", "INVOICE", "", "Digital solutions. Built for growth.",
    "Invoice: " + clean(invoice.invoice_number), "Issue date: " + clean(invoice.issue_date),
    "Due date: " + clean(invoice.due_date || "Upon receipt"), "", "BILL TO",
    clean(invoice.client?.company_name || invoice.client?.display_name || "Client"),
    " ", "DESCRIPTION", ...wrap(invoice.title),
    ...(invoice.description ? wrap(invoice.description) : []), "",
    "Subtotal: " + currency + " " + fmt(invoice.subtotal),
    "Tax / additional charges: " + currency + " " + fmt(invoice.tax_amount),
    "TOTAL DUE: " + currency + " " + fmt(invoice.total_amount),
    "Amount paid: " + currency + " " + fmt(invoice.amount_paid),
    "Balance: " + currency + " " + fmt(Number(invoice.total_amount) - Number(invoice.amount_paid)),
    "Status: " + clean(invoice.status.replaceAll("_", " ")), "", "PAYMENT HISTORY"
  ];
  for (const p of invoice.payments || []) rows.push(...wrap(clean(p.created_at) + " | " + clean(p.payment_method) + " | " + currency + " " + fmt(p.amount) + (p.payment_reference ? " | " + clean(p.payment_reference) : "")));
  if (!(invoice.payments || []).length) rows.push("No payments recorded.");
  rows.push("", "Thank you for choosing Aderova Digital.", "For billing enquiries, please contact the Aderova Digital team.");
  const commands = ["BT", "/F1 22 Tf", "48 790 Td", "(" + rows.shift() + ") Tj", "/F1 10 Tf"];
  let y = 752;
  for (const line of rows) { if (y < 48) break; commands.push("1 0 0 1 48 " + y + " Tm", "(" + clean(line) + ") Tj"); y -= 17; }
  commands.push("ET");
  const stream = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream"
  ];
  let output = "%PDF-1.4\n"; const offsets = [0];
  for (let i = 0; i < objects.length; i++) { offsets.push(output.length); output += (i + 1) + " 0 obj\n" + objects[i] + "\nendobj\n"; }
  const xref = output.length; output += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) output += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  output += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF";
  return new TextEncoder().encode(output);
}
