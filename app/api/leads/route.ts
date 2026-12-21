import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const runtime = "nodejs";

const leadSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional().default(""),
  businessWebsite: z.string().trim().max(300).optional().default("").refine(value => !value || value.startsWith("https://") || value.startsWith("http://"), "Enter a valid website URL."),
  country: z.string().trim().max(80).optional().default(""),
  company: z.string().trim().max(120).optional().default(""),
  service: z.string().trim().max(100).optional().default(""),
  budget: z.string().trim().max(50).optional().default(""),
  message: z.string().trim().min(15).max(4000),
  consent: z.literal(true),
  website: z.string().max(0).optional().default("")
});

function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    if (rawBody.length > 16_000) return NextResponse.json({ error: "The submitted form is too large." }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(rawBody); } catch { return NextResponse.json({ error: "Invalid request. Please try again." }, { status: 400 }); }
    const parsed = leadSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Please check the form fields and consent box, then try again." }, { status: 400 });
    if (parsed.data.website) return NextResponse.json({ ok: true }, { status: 200 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) return NextResponse.json({ error: "The enquiry service is being configured. Please try again shortly." }, { status: 503 });

    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const email = parsed.data.email.toLowerCase();
    const ipHash = createHash("sha256").update((process.env.LEAD_IP_HASH_SECRET || serviceRoleKey) + ":" + getClientIp(request)).digest("hex");

    const { data: allowed, error: rateLimitError } = await supabase.rpc("consume_lead_submission", { p_ip_hash: ipHash });
    if (rateLimitError) {
      console.error("Lead rate-limit check failed:", rateLimitError.message);
      return NextResponse.json({ error: "The enquiry service is temporarily unavailable. Please try again shortly." }, { status: 503 });
    }
    if (allowed !== true) {
      return NextResponse.json(
        { error: "Too many enquiries have been sent from this connection. Please try again in an hour." },
        { status: 429, headers: { "Retry-After": "3600" } }
      );
    }

    let sourcePage: string | null = null;
    const referer = request.headers.get("referer");
    if (referer) {
      try { sourcePage = new URL(referer).pathname.slice(0, 300) || null; } catch { sourcePage = null; }
    }

    const { data: lead, error: insertError } = await supabase.from("leads").insert({
      full_name: parsed.data.name, email, phone: parsed.data.phone || null,
      company: parsed.data.company || null, website: parsed.data.businessWebsite || null,
      country: parsed.data.country || null,
      service_interest: parsed.data.service ? [parsed.data.service] : [],
      budget_range: parsed.data.budget || null, message: parsed.data.message,
      source: "website", source_page: sourcePage,
      consent_to_contact: true, consent_at: new Date().toISOString(),
      metadata: { ip_hash: ipHash, user_agent: request.headers.get("user-agent") || null }
    }).select("id").single();

    if (insertError || !lead) {
      console.error("Lead persistence failed:", insertError?.message || "No lead returned");
      return NextResponse.json({ error: "We could not save your enquiry. Please try again." }, { status: 502 });
    }

    const recipient = process.env.LEADS_TO_EMAIL;
    let notificationSent = false;
    if (recipient) {
      const emailText = ["Lead ID: " + lead.id, "Name: " + parsed.data.name, "Email: " + email, "Phone: " + (parsed.data.phone || "Not provided"),
        "Country: " + (parsed.data.country || "Not provided"), "Business website: " + (parsed.data.businessWebsite || "Not provided"),
        "Company: " + (parsed.data.company || "Not provided"), "Service: " + (parsed.data.service || "Not specified"),
        "Budget: " + (parsed.data.budget || "Not specified"), "", "Project details:", parsed.data.message].join("\\n");
      const { data: queued, error: queueError } = await supabase.from("lead_email_outbox").insert({
        lead_id: lead.id,
        recipient,
        reply_to: email,
        subject: "New Aderova website enquiry — " + parsed.data.name,
        text_body: emailText
      }).select("id,recipient,reply_to,subject,text_body,attempts").single();

      if (queueError || !queued) {
        console.error("Lead email queue insert failed:", queueError?.message || "No queue record returned");
      } else {
        const { deliverLeadEmail } = await import("@/lib/lead-email");
        const delivery = await deliverLeadEmail(supabase, queued);
        notificationSent = delivery.sent;
      }
    } else {
      console.warn("Lead email queued delivery skipped: LEADS_TO_EMAIL is not configured.");
    }
    return NextResponse.json({ ok: true, leadId: lead.id, notificationSent }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request. Please try again." }, { status: 400 });
  }
}
