import { Activity, ArrowUpRight, BriefcaseBusiness, ShoppingCart, Target, Users } from "lucide-react";

type PulsePayload = {
  source: string;
  window: { from: string; to: string; days: number };
  metrics: {
    activeClients: number;
    activeCampaigns: number;
    leads: number;
    paidOrders: number;
    paidOrderValueByCurrency: Record<string, number>;
    campaignSpendByCurrency: Record<string, number>;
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
  const baseOrigin = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : process.env.NEXT_PUBLIC_SITE_URL || "https://aderova.online";
  let data: PulsePayload | null = null;
  try {
    const response = await fetch(new URL("/api/pulse-metrics", baseOrigin), {
      cache: "no-store",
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
      <div className="pulse-public-finance">
        <div><span>PAID ORDER VALUE</span><strong>{formatMoney(data.metrics.paidOrderValueByCurrency)}</strong></div>
        <div><span>CAMPAIGN SPEND</span><strong>{formatMoney(data.metrics.campaignSpendByCurrency)}</strong></div>
      </div>
      <p className="pulse-public-note">Aggregate operational figures from Aderova Pulse. Financial values are grouped by currency and are not combined. Updated {new Date(data.updatedAt).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}.</p>
    </> : <div className="pulse-public-fallback">
      <div className="pulse-public-symbol">P<span>.</span></div>
      <div><p>ONE CONNECTED VIEW</p><h3>Every lead.<br/>Every follow-up.<br/><em>Moving forward.</em></h3><p>Aderova Pulse brings sales activity, customer relationships and campaign performance into one focused workspace.</p></div>
    </div>}
    <a href="https://aderovapulse.vercel.app" target="_blank" rel="noreferrer" className="pulse-public-link">Explore Aderova Pulse CRM <ArrowUpRight size={15}/></a>
  </div>;
}
