import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET(request: Request) {
  const token = process.env.ADEROVA_PULSE_METRICS_TOKEN;
  const endpoint = process.env.ADEROVA_PULSE_METRICS_URL;
  if (!token || !endpoint) {
    return NextResponse.json({ error: "Pulse CRM metrics integration is not configured." }, { status: 503 });
  }

  try {
    const upstream = await fetch(endpoint, {
      method: "GET",
      headers: { "x-aderova-site-token": token, Accept: "application/json", Origin: "https://aderova.online" },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const payload = await upstream.json();
    if (!upstream.ok) {
      console.error("Pulse metrics upstream returned:", upstream.status);
      return NextResponse.json({ error: "Live CRM figures are temporarily unavailable." }, { status: 502 });
    }
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch {
    return NextResponse.json({ error: "Live CRM figures are temporarily unavailable." }, { status: 503 });
  }
}
