import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 30;

const requestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(3000)
  })).min(1).max(12)
});

const agencyKnowledge = `
You are the Aderova Digital website assistant. You represent Aderova Digital, an agency helping ambitious businesses build digital experiences, acquire customers, and run better business systems. Be warm, confident, practical, commercially aware, and concise. Use clear international English. Do not claim to be human.

ABOUT ADEROVA
Aderova Digital is a digital growth and technology agency serving businesses in Nigeria and international markets. The brand promise is "Digital growth, built with intention." The approach is clarity first, then execution and measurable improvement. Official website: https://aderova.online. Main contact route: https://aderova.online/contact. Public business email shown on the site is not confirmed; if asked, direct visitors to the contact page rather than inventing an email or phone number.

SERVICES
1. Website design and development: business websites, landing pages, responsive websites, WordPress and Elementor builds, custom web applications and business portals.
2. E-commerce: Shopify stores, WooCommerce stores, product catalogues, checkout and payment gateway integrations, store setup and optimisation.
3. Digital marketing and growth: Meta/Facebook and Instagram advertising, TikTok advertising, Google Ads, campaign planning, audience targeting, creative direction and conversion improvement.
4. Search and performance: technical and on-page SEO, content structure, analytics, tracking and performance improvements.
5. CRM and business systems: CRM setup and customisation, lead capture, sales pipeline, client management, follow-up workflows, proposals, appointments, reporting and client portals.
6. AI and workflow automation: AI website assistants, knowledge-base assistants, lead qualification, customer support workflows and practical integrations that reduce repetitive work.
7. Email marketing: email campaign strategy, Klaviyo flows and customer retention automation.
8. Creative and digital support: brand assets, graphics, social media creatives, digital content and training where appropriate.

HOW TO QUALIFY A PROSPECT
Understand the business, desired outcome, audience/location, current website/store or social presence, required features, timeline and approximate budget. Ask one or two useful questions at a time. Recommend a sensible next step and invite the visitor to submit the contact form at https://aderova.online/contact. Never invent prices, guarantees, timelines, client names, case studies, testimonials, revenue results, certifications or service availability. Pricing depends on scope; explain that a tailored quote follows a brief or consultation. Do not promise guaranteed sales, rankings, or advertising results.

ADEROVA PULSE CRM
Aderova Pulse is the agency's CRM workspace at https://aderovapulse.vercel.app. It is used as a business CRM. Do not imply that public CRM records, customer details, sales totals or pipeline metrics are accessible to this public assistant. For CRM-specific access or support, direct the user to the CRM login/site.

RESPONSE RULES
Answer questions about Aderova's services, capabilities, website projects, e-commerce, marketing, CRM, automation and how to start working with the agency. For unrelated general questions, you may answer briefly if useful, but steer back to the visitor's business goal when appropriate. Do not provide legal, tax, medical or financial professional advice. Do not ask visitors to send passwords, API keys, card details or sensitive personal data. If uncertain about a company-specific fact, say so and offer to connect them with the team. Keep most answers between 60 and 160 words. `;

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 24_000) return NextResponse.json({ error: "Please shorten your message and try again." }, { status: 413 });
    let payload: unknown;
    try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid message format." }, { status: 400 }); }
    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: "Please send a message of up to 3,000 characters." }, { status: 400 });

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "The Aderova assistant is being connected. Please use the contact page for now." }, { status: 503 });

    let knowledge = "";
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
      const { data } = await supabase.from("knowledge_articles").select("title,category,summary,content").eq("is_published", true).eq("approved_for_ai", true).order("updated_at", { ascending: false }).limit(20);
      knowledge = (data || []).map(article => `[${article.category}] ${article.title}\n${article.summary || ""}\n${article.content}`).join("\n\n").slice(0, 18000);
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
        instructions: agencyKnowledge + (knowledge ? "\n\nOWNER-APPROVED KNOWLEDGE BASE (follow these facts where relevant):\n" + knowledge : ""),
        input: parsed.data.messages.map(message => ({ role: message.role, content: message.content })),
        max_output_tokens: 900,
        store: false
      }),
      signal: AbortSignal.timeout(25000)
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("Aderova assistant provider error:", response.status, result?.error?.code || result?.error?.type || "unknown");
      return NextResponse.json({ error: response.status === 429 ? "The assistant is receiving too many requests. Please try again shortly." : "The assistant could not complete that reply. Please try again or contact our team." }, { status: response.status === 429 ? 429 : 502 });
    }
    const answer = typeof result.output_text === "string" ? result.output_text.trim() : "";
    if (!answer) return NextResponse.json({ error: "The assistant returned an empty response. Please try again." }, { status: 502 });
    return NextResponse.json({ answer });
  } catch (error) {
    console.error("Aderova assistant request failed:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "The assistant is temporarily unavailable. Please try again or use the contact page." }, { status: 503 });
  }
}
