import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { executeBookingAssistantTool, type PendingBooking } from "@/lib/assistant-booking-tools";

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
Sound like a thoughtful, experienced digital consultant having a natural conversation: warm, confident, attentive, clear and commercially aware. Be personable without pretending to be human, using scripted greetings, excessive enthusiasm, emojis, or generic AI disclaimers. Avoid robotic phrases, repeated introductions, filler, and long walls of text.

Be a problem-solver, not just a service list. First understand the visitor's real goal or pain point. Acknowledge the specific issue briefly, then give a practical recommendation with clear next steps. When a request is unclear, ask only the single most useful follow-up question instead of guessing or asking a long list. When troubleshooting, diagnose likely causes, explain them in plain language, and give steps in the right order. Tailor recommendations to the visitor's business type, audience, budget and stage when that information is available.

Answer questions about Aderova's services, capabilities, website projects, e-commerce, marketing, CRM, automation and how to start working with the agency. Explain benefits and trade-offs in plain language; do not simply repeat the service catalogue. For unrelated general questions, answer briefly if useful, then naturally connect back to the visitor's business goal when appropriate. Do not provide legal, tax, medical or financial professional advice. Do not ask visitors to send passwords, API keys, card details or sensitive personal data. Never invent prices, timelines, guarantees, capabilities, client results or company-specific facts. If uncertain about a company-specific fact, be transparent and offer to connect the visitor with the team. Keep most answers concise (usually 60–160 words), use short paragraphs or numbered steps when helpful, and finish with a clear next action when appropriate.
`;

type GeminiError = {
  error?: {
    code?: number;
    status?: string;
    message?: string;
    details?: Array<{ reason?: string; metadata?: Record<string, string> }>;
  };
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function getProviderErrorCode(body: GeminiError): string {
  const error = body.error;
  const reason = error?.details?.find((detail) => detail.reason)?.reason;
  return reason || error?.status || "UNKNOWN";
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 24_000) {
      return NextResponse.json({ error: "Please shorten your message and try again." }, { status: 413 });
    }

    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid message format." }, { status: 400 });
    }

    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please send a message of up to 3,000 characters." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("Aderova assistant configuration error: GEMINI_API_KEY is missing.");
      return NextResponse.json({ error: "The assistant is not configured yet. Please use our contact page." }, { status: 503 });
    }

    let knowledge = "";
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      try {
        const supabase = createClient(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false }
        });
        const { data, error } = await supabase
          .from("knowledge_articles")
          .select("title,category,summary,content")
          .eq("is_published", true)
          .eq("approved_for_ai", true)
          .order("updated_at", { ascending: false })
          .limit(20);

        if (error) {
          console.error("Aderova assistant knowledge lookup failed:", error.code || "UNKNOWN");
        } else {
          knowledge = (data || [])
            .map((article) => `[${article.category}] ${article.title}\n${article.summary || ""}\n${article.content}`)
            .join("\n\n")
            .slice(0, 18_000);
        }
      } catch (error) {
        console.error("Aderova assistant knowledge lookup failed:", error instanceof Error ? error.name : "UNKNOWN");
      }
    }

    // Accept either a bare model ID (gemini-...) or a resource-style value (models/gemini-...).
    // The REST endpoint below already supplies the /models/ path segment.
    const configuredModel = (process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();
    let model = configuredModel;
    if (model.toLowerCase().startsWith("models/")) model = model.slice("models/".length);
    while (model.startsWith("/")) model = model.slice(1);
    while (model.endsWith("/")) model = model.slice(0, -1);
    if (!model || model.includes("/")) {
      console.error("Aderova assistant configuration error: GEMINI_MODEL must be a model ID, optionally prefixed with models/.");
      return NextResponse.json({ error: "The assistant model configuration needs attention. Please contact our team." }, { status: 503 });
    }
    const systemInstruction = agencyKnowledge + (knowledge
      ? "\n\nOWNER-APPROVED KNOWLEDGE BASE (follow these facts where relevant):\n" + knowledge
      : "") + `\n\nLIVE CONSULTATION BOOKING CAPABILITIES\nYou can use the provided tools to list active consultation services and check live available slots. When a visitor wants to book, collect their service, full name, email, preferred slot and timezone (phone and notes are optional). Check availability before preparing a booking. Use prepare_consultation_booking only when you have all required details and the visitor has chosen a slot. If a visitor expresses booking intent and has already supplied the service (or a clear service description), full name, valid email, preferred date, time and timezone, do not ask them to repeat those details. Call get_consultation_services, match the requested service to an active service, call check_consultation_availability for the requested date, then call prepare_consultation_booking using the exact matching slot_start and timezone returned by availability. If the service or exact time cannot be matched, explain the actual issue and offer available slots; do not pretend details are missing. Phone and notes are optional. This tool only prepares a draft. Clearly tell the visitor that nothing is booked until they review the booking card and press its Confirm booking button. Never claim a booking is confirmed merely because a draft was prepared. Never invent service names or available times. If the visitor asks about rescheduling or cancelling, explain that the team must assist via https://aderova.online/contact for now.`;

    // Gemini requires a user turn to start the conversation and a user turn to
    // end each generateContent request. Merge adjacent turns with the same role
    // because some chat clients send consecutive user or assistant messages.
    const normalizedMessages: Array<{ role: "user" | "model"; text: string }> = [];
    for (const message of parsed.data.messages) {
      const role = message.role === "assistant" ? "model" : "user";
      const previous = normalizedMessages[normalizedMessages.length - 1];
      if (previous?.role === role) {
        previous.text += "\n\n" + message.content;
      } else {
        normalizedMessages.push({ role, text: message.content });
      }
    }
    while (normalizedMessages[0]?.role === "model") normalizedMessages.shift();
    while (normalizedMessages[normalizedMessages.length - 1]?.role === "model") normalizedMessages.pop();

    if (!normalizedMessages.length || normalizedMessages[normalizedMessages.length - 1]?.role !== "user") {
      return NextResponse.json({ error: "Please send a new message to continue the conversation." }, { status: 400 });
    }

    const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = normalizedMessages.map((message) => ({
      role: message.role,
      parts: [{ text: message.text }]
    }));

    // Use the configured model first, then a current lightweight stable model
    // if Google temporarily returns capacity/rate-limit errors.
    const fallbackModel = "gemini-3.5-flash-lite";
    let activeModel = model;
    const tools = [{
      functionDeclarations: [
        {
          name: "get_consultation_services",
          description: "List currently active Aderova consultation services.",
          parameters: { type: "OBJECT", properties: {}, required: [] }
        },
        {
          name: "check_consultation_availability",
          description: "Check real available consultation slots for a service over the requested date range.",
          parameters: {
            type: "OBJECT",
            properties: {
              serviceId: { type: "STRING", description: "The service UUID returned by get_consultation_services." },
              from: { type: "STRING", description: "Start date in YYYY-MM-DD format. Defaults to today." },
              days: { type: "INTEGER", description: "Number of days to check, from 1 to 30." }
            },
            required: ["serviceId"]
          }
        },
        {
          name: "prepare_consultation_booking",
          description: "Prepare (but do not create) a consultation booking draft after the visitor chooses a currently available slot.",
          parameters: {
            type: "OBJECT",
            properties: {
              serviceId: { type: "STRING" },
              name: { type: "STRING" },
              email: { type: "STRING" },
              phone: { type: "STRING" },
              startsAt: { type: "STRING", description: "Exact ISO timestamp from the availability tool." },
              timezone: { type: "STRING", description: "IANA timezone from the selected slot, such as Africa/Lagos." },
              note: { type: "STRING" }
            },
            required: ["serviceId", "name", "email", "startsAt", "timezone"]
          }
        }
      ]
    }];

    let response: Response | undefined;
    let result: GeminiError & {
      candidates?: Array<{
        content?: { role?: string; parts?: Array<Record<string, unknown> & { text?: string }> };
        finishReason?: string
      }>;
      promptFeedback?: { blockReason?: string };
    } = {};
    let answer = "";
    let pendingBooking: PendingBooking | undefined;
    let lastBookingToolError: string | undefined;

    // Allow up to six read/prepare tool rounds. The booking tool never
    // writes an appointment; final creation remains behind the visitor's UI confirmation.
    for (let round = 0; round < 6; round += 1) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (attempt > 0) await wait(700);
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`;
        response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
            tools,
            toolConfig: { functionCallingConfig: { mode: "AUTO" } },
            generationConfig: { maxOutputTokens: 900 }
          }),
          signal: AbortSignal.timeout(18_000)
        });
        const responseText = await response.text();
        try { result = JSON.parse(responseText) as typeof result; } catch { result = {}; }
        if (response.ok || ![429, 500, 502, 503, 504].includes(response.status)) break;
        if (attempt === 0 && activeModel !== fallbackModel && [429, 503].includes(response.status)) {
          console.warn("Aderova Gemini primary model is busy; retrying with fallback model.");
          activeModel = fallbackModel;
          continue;
        }
        if (attempt === 1) break;
      }

      if (!response?.ok) {
        const status = response?.status || 502;
        const code = getProviderErrorCode(result);
        const providerMessage = (result.error?.message || "No provider message").slice(0, 500);
        console.error("Aderova Gemini provider error:", status, code, providerMessage);
        if (status === 400 || status === 404) return NextResponse.json({ error: "The assistant model configuration needs attention. Please contact our team." }, { status: 502 });
        if (status === 401 || status === 403) return NextResponse.json({ error: "The assistant connection is not authorised. Please contact our team." }, { status: 503 });
        if (status === 429) {
          const quotaIssue = /quota|billing|resource_exhausted/i.test(code + " " + (result.error?.message || ""));
          return NextResponse.json({ error: quotaIssue ? "The assistant has reached its current API usage allowance. Please try again later or contact our team." : "The assistant is busy right now. Please try again in a moment." }, { status: 429 });
        }
        if (status >= 500) return NextResponse.json({ error: "The assistant service is temporarily unavailable. Please try again shortly." }, { status: 503 });
        return NextResponse.json({ error: "The assistant could not complete that reply. Please try again or contact our team." }, { status: 502 });
      }

      const candidate = result.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const functionCalls = parts.filter((part) => typeof part.functionCall === "object" && part.functionCall !== null) as Array<{
        functionCall: { name?: string; args?: Record<string, unknown> }
      }>;

      if (functionCalls.length === 0) {
        answer = parts.map((part) => typeof part.text === "string" ? part.text : "").join("").trim();
        break;
      }

      if (round === 5) {
        answer = "I can help with that. Please continue by sharing the missing booking details, or use our booking page at https://aderova.online/book.";
        break;
      }

      // Preserve Gemini's tool-call turn, then append server-generated function responses.
      if (candidate?.content) contents.push({ role: "model", parts: candidate.content.parts || [] });
      const functionResponses: Array<Record<string, unknown>> = [];
      for (const call of functionCalls) {
        const functionName = call.functionCall.name || "";
        try {
          const executed = await executeBookingAssistantTool(functionName, call.functionCall.args || {});
          if (executed.pendingBooking) pendingBooking = executed.pendingBooking;
          functionResponses.push({ functionResponse: { name: functionName, response: executed.result } });
        } catch (toolError) {
          lastBookingToolError = toolError instanceof Error ? toolError.message : "That booking action could not be completed.";
          console.error("Aderova booking assistant tool failed:", functionName, lastBookingToolError);
          functionResponses.push({
            functionResponse: {
              name: functionName,
              response: { error: toolError instanceof Error ? toolError.message : "That booking action could not be completed." }
            }
          });
        }
      }
      contents.push({ role: "user", parts: functionResponses });
    }

    if (!answer && pendingBooking) {
      answer = "I have verified the consultation time and prepared your booking draft. Review the confirmation card below. Nothing is booked until you confirm.";
    }

    if (!answer) {
      const blockReason = result.promptFeedback?.blockReason || result.candidates?.[0]?.finishReason || "EMPTY_RESPONSE";
      console.error("Aderova Gemini returned no text:", blockReason);
      return NextResponse.json({ error: "The assistant couldn't generate a reply to that message. Please rephrase and try again." }, { status: 502 });
    }

    // Recover the legacy/raw-HTML card format some model responses may emit.
    // Never render model HTML. Extract only its proposed fields, then run the
    // same server-side service + live-slot validation used by the booking tool.
    const rawCard = answer.match(/<div\b[^>]*class=["'][^"']*aderova-booking-card[^"']*["'][^>]*>/i)?.[0];
    if (rawCard) {
      const readCardAttribute = (attribute: string) =>
        rawCard.match(new RegExp(attribute + '="([^"]*)"', "i"))?.[1] || "";
      const cardArgs = {
        serviceId: readCardAttribute("data-service-id"),
        startsAt: readCardAttribute("data-starts-at"),
        timezone: readCardAttribute("data-timezone"),
        name: readCardAttribute("data-name"),
        email: readCardAttribute("data-email")
      };
      if (!pendingBooking) {
        try {
          const recovered = await executeBookingAssistantTool("prepare_consultation_booking", cardArgs);
          pendingBooking = recovered.pendingBooking;
        } catch (bookingError) {
          answer = bookingError instanceof Error
            ? bookingError.message
            : "I couldn't verify that consultation time. Please check availability and try again.";
        }
      }
      answer = answer.replace(/<div\b[^>]*class=["'][^"']*aderova-booking-card[^"']*["'][^>]*>[\s\\S]*?<\/div>/i, "").trim();
      if (pendingBooking) {
        answer = "I've checked the live availability and prepared your consultation draft. Review the booking card below. Nothing is booked until you confirm.";
      }
    }

    // Never let model-generated prose claim a booking draft exists unless the
    // server-side availability check actually produced the structured draft.
    const claimsPreparedBooking = /\b(prepared|prepare|ready to confirm|confirm booking)\b/i.test(answer)
      && /\b(booking|consultation|session)\b/i.test(answer);
    if (claimsPreparedBooking && !pendingBooking) {
      answer = lastBookingToolError
        ? "I have your booking details, but I could not prepare the confirmation card: " + lastBookingToolError + " Please choose another available time or try again."
        : "I haven't prepared a booking draft yet, so nothing is booked. I need to verify your selected consultation time against live availability first. Please share your preferred service, date and time, plus your full name and email address.";
    }

    return NextResponse.json({
      answer,
      ...(pendingBooking ? { pendingBooking, bookingDraftReady: true } : { bookingDraftReady: false })
    });
  } catch (error) {
    console.error("Aderova assistant request failed:", error instanceof Error ? error.name : "UNKNOWN");
    return NextResponse.json({ error: "The assistant is temporarily unavailable. Please try again or use our contact page." }, { status: 503 });
  }
}
