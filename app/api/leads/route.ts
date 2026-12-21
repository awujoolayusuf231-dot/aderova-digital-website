import { NextResponse } from "next/server";
import { z } from "zod";

const leadSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  company: z.string().trim().max(120).optional().default(""),
  service: z.string().trim().max(100).optional().default(""),
  budget: z.string().trim().max(50).optional().default(""),
  message: z.string().trim().min(15).max(4000),
  website: z.string().max(0).optional().default("")
});

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = leadSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Please check the form fields and try again." }, { status: 400 });
    if (parsed.data.website) return NextResponse.json({ ok: true });

    // Fail closed until mail delivery is configured; never claim an unpersisted lead was saved.
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.LEADS_FROM_EMAIL;
    const to = process.env.LEADS_TO_EMAIL;
    if (!apiKey || !from || !to) {
      return NextResponse.json({ error: "The enquiry service is being configured. Please try again shortly." }, { status: 503 });
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from, to: [to], reply_to: parsed.data.email,
        subject: `New Aderova website enquiry — ${parsed.data.name}`,
        text: [
          `Name: ${parsed.data.name}`, `Email: ${parsed.data.email}`,
          `Company: ${parsed.data.company || "Not provided"}`,
          `Service: ${parsed.data.service || "Not specified"}`,
          `Budget: ${parsed.data.budget || "Not specified"}`, "",
          "Project details:", parsed.data.message
        ].join("\n")
      }),
      cache: "no-store"
    });
    if (!response.ok) return NextResponse.json({ error: "We could not deliver your enquiry just now. Please try again." }, { status: 502 });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request. Please try again." }, { status: 400 });
  }
}
