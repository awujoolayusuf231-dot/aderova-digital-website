import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deliverLeadEmail } from "@/lib/lead-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json({ error: "Email queue is not configured." }, { status: 503 });
  }

  const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: pending, error } = await supabase.from("lead_email_outbox")
    .select("id,recipient,reply_to,subject,text_body,attempts")
    .eq("status", "pending")
    .lte("next_attempt_at", new Date().toISOString())
    .order("created_at", { ascending: true })
    .limit(10);

  if (error) {
    console.error("Lead email queue read failed:", error.message);
    return NextResponse.json({ error: "Could not read email queue." }, { status: 500 });
  }

  let sent = 0;
  let deferred = 0;
  for (const email of pending || []) {
    const result = await deliverLeadEmail(supabase, email);
    if (result.sent) sent += 1;
    else deferred += 1;
  }
  return NextResponse.json({ processed: pending?.length || 0, sent, deferred });
}
