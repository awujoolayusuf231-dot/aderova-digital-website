import { ArrowUpRight, BriefcaseBusiness, ShoppingCart, Target, Users } from "lucide-react";

type PulsePayload = {
  source: string;
  window: { from: string; to: string; days: number };
  metrics: {
    activeClients: number;
    activeCampaigns: number;
    leads: number;
    paidOrders: number;
  };
  updatedAt: string;
};

function formatNumber(value: number) {
  return new Intl.NumberFormat("en").format(value || 0);
}
function formatMoney(values: Record<string, number>) {
  return Object.entries(values || {}).map(([currency, amount]) =>
    new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount)
  ).join(" · ") || "No recorded value yet";
}

export async function PulseMetricsShowcase() {
  const endpoint = process.env.ADEROVA_PULSE_METRICS_URL;
  const token = process.env.ADEROVA_PULSE_METRICS_TOKEN;
  let data: PulsePayload | null = null;
  try {
    if (!endpoint || !token) throw new Error("Pulse metrics integration is not configured.");
    const response = await fetch(endpoint, {
      headers: { "x-aderova-site-token": token, Origin: "https://aderova.online", Accept: "application/json" },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(12000),
    });
    if (response.ok) data = await response.json() as PulsePayload;
  } catch {
    data = null;
  }

  return <div className="pulse-public-card">
    <div className="pulse-public-top">
      <div><span>ADEROVA BUSINESS SYSTEMS</span><strong>Pulse CRM</strong></div>
      <span className="pulse-public-live"><i/> {data ? "LIVE FIGURES" : "CRM WORKSPACE"}</span>
    </div>
    {data ? <>
      <div className="pulse-public-window">PULSE PERFORMANCE / LAST 30 DAYS</div>
      <div className="pulse-public-stats">
        <article><Users size={17}/><span>Active clients</span><strong>{formatNumber(data.metrics.activeClients)}</strong></article>
        <article><BriefcaseBusiness size={17}/><span>Active campaigns</span><strong>{formatNumber(data.metrics.activeCampaigns)}</strong></article>
        <article><Target size={17}/><span>New CRM leads</span><strong>{formatNumber(data.metrics.leads)}</strong></article>
        <article><ShoppingCart size={17}/><span>Paid orders</span><strong>{formatNumber(data.metrics.paidOrders)}</strong></article>
      </div>
      <p className="pulse-public-note">Aggregate operational counts from Aderova Pulse. Financial totals and customer details remain private. Updated {new Date(data.updatedAt).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}.</p>
    </> : <div className="pulse-public-fallback">
      <div className="pulse-public-symbol">P<span>.</span></div>
      <div><p>ONE CONNECTED VIEW</p><h3>Every lead.<br/>Every follow-up.<br/><em>Moving forward.</em></h3><p>Aderova Pulse brings sales activity, customer relationships and campaign performance into one focused workspace.</p></div>
    </div>}
    <a href="https://aderovapulse.vercel.app" target="_blank" rel="noreferrer" className="pulse-public-link">Explore Aderova Pulse CRM <ArrowUpRight size={15}/></a>
  </div>;
}
