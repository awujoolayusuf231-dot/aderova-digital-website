import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Code2, LineChart, ShoppingBag, Sparkles, Target, Workflow, Bot } from "lucide-react";

const services = [
  { number: "01", icon: Code2, title: "Websites & digital products", text: "Digital experiences that make your business easier to trust, use and choose." },
  { number: "02", icon: ShoppingBag, title: "E-commerce solutions", text: "Online stores built to turn product interest into confident purchases." },
  { number: "03", icon: Target, title: "Digital marketing & growth", text: "Smarter campaigns that put your offer in front of the people who matter." },
  { number: "04", icon: LineChart, title: "Search & performance", text: "SEO, analytics and conversion thinking that make every improvement count." },
  { number: "05", icon: Workflow, title: "CRM & business systems", text: "Keep leads, clients, projects and follow-ups organised in one connected workspace." },
  { number: "06", icon: Bot, title: "AI & workflow automation", text: "Reduce repetitive work with practical AI assistants and connected business workflows." }
];

export default function HomePage() {
  return <>
    <section className="overflow-hidden">
      <div className="container home-hero grid min-h-[690px] items-center gap-12 py-20 md:grid-cols-[1.05fr_.95fr] md:py-24">
        <div className="home-hero-copy relative z-10">
          <span className="eyebrow">Digital growth, built with intention</span>
          <h1 className="display hero-reveal hero-reveal-2 mt-7 max-w-[760px]">Make your next move <span className="text-[#e5232d]">matter.</span></h1>
          <p className="hero-reveal hero-reveal-3 mt-8 max-w-[530px] text-lg leading-8 text-neutral-600">We help ambitious businesses turn digital complexity into clear experiences, stronger customer connections and measurable growth.</p>
          <div className="hero-reveal hero-reveal-4 mt-10 flex flex-wrap gap-3"><Link href="/contact" className="btn btn-red">Let’s build something <ArrowUpRight size={17}/></Link><Link href="/services" className="btn btn-outline">Explore our services <ArrowRight size={16}/></Link></div>
          <div className="hero-reveal hero-reveal-5 mt-16 flex items-center gap-4 text-xs font-semibold text-neutral-500"><span className="grid h-9 w-9 place-items-center rounded-full border border-black/15"><ArrowDown size={15}/></span>Scroll to discover what’s possible</div>
        </div>
        <div className="hero-art hero-art-animated grid-pattern">
          <div className="hero-art-label absolute left-8 top-8 z-10 max-w-[170px] text-[11px] font-bold uppercase tracking-[.2em] text-white/80">Ideas into impact / 001</div>
          <div className="hero-orbit"><span>A.</span></div>
          <div className="hero-art-statement absolute bottom-8 left-8 z-10 max-w-[260px] text-white"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/65">The Aderova approach</p><p className="mt-3 text-3xl font-black leading-[1.04] tracking-[-.055em]">Clarity first.<br/>Momentum next.</p></div>
          <div className="hero-art-index absolute bottom-8 right-8 z-10 text-xs font-bold text-white/70">01 — 04</div>
        </div>
      </div>
    </section>

    <section className="border-y border-black/10 bg-[#f7f5f1] py-7"><div className="container flex flex-wrap items-center justify-between gap-5 text-[11px] font-extrabold uppercase tracking-[.17em] text-neutral-500"><span>Strategy that sees the bigger picture</span><span className="text-[#e5232d]">/</span><span>Creative that earns attention</span><span className="text-[#e5232d]">/</span><span>Technology that moves business</span></div></section>

    <section className="container py-20 md:py-28">
      <div className="grid gap-12 lg:grid-cols-[.85fr_1.15fr] lg:items-center">
        <div><span className="eyebrow">A clearer way to run your business</span><h2 className="section-title mt-6">Your CRM should create <span className="text-[#e5232d]">momentum.</span></h2><p className="mt-6 max-w-xl text-base leading-8 text-neutral-600">Aderova designs connected business systems that help teams capture enquiries, manage opportunities, organise client work and stay on top of every follow-up.</p><ul className="mt-7 grid gap-3 text-sm text-neutral-600"><li>✓ Lead pipeline and enquiry tracking</li><li>✓ Client, project and task visibility</li><li>✓ Follow-up reminders and reporting</li><li>✓ Workflow automation and AI-ready processes</li></ul><Link href="/services" className="btn btn-red mt-9">Explore CRM & automation <ArrowUpRight size={16}/></Link></div>
        <div className="crm-preview" aria-label="Illustrative CRM dashboard preview">
          <div className="crm-preview-top"><div><span>ADEROVA WORKSPACE</span><strong>Business overview</strong></div><span className="crm-preview-live">SAMPLE VIEW</span></div>
          <div className="crm-preview-stats"><article><span>Open leads</span><strong>128</strong><small>Pipeline overview</small></article><article><span>Active clients</span><strong>34</strong><small>Relationship tracking</small></article><article><span>Follow-ups</span><strong>16</strong><small>Needs attention</small></article></div>
          <div className="crm-preview-bottom"><div><span>OPPORTUNITY PIPELINE</span><div className="crm-pipeline"><i/><i/><i/><i/></div><div className="crm-pipeline-labels"><span>New</span><span>Contacted</span><span>Proposal</span><span>Won</span></div></div><div className="crm-preview-task"><span>NEXT ACTION</span><strong>Follow up with a new enquiry</strong><small>Keep every opportunity moving.</small></div></div>
          <p className="crm-preview-note">Illustrative interface — not live customer or CRM records.</p>
        </div>
      </div>
    </section>

    <section className="container py-28 md:py-36">
      <div className="grid gap-12 md:grid-cols-[.8fr_1.2fr]"><div><span className="eyebrow">Why Aderova</span><p className="mt-6 max-w-xs text-sm leading-7 text-neutral-500">Your business doesn’t need more digital noise. It needs a clear path from where you are to where you want to be.</p></div><div><h2 className="section-title max-w-[850px]">Good ideas deserve more than a website. They deserve a <span className="text-[#e5232d]">system for growth.</span></h2><p className="mt-8 max-w-2xl text-base leading-8 text-neutral-600">From the first impression to the final conversion, we connect the pieces that shape how customers discover, experience and choose your business.</p><Link href="/about" className="mt-8 inline-flex items-center gap-3 border-b border-[#e5232d] pb-2 text-sm font-bold">Get to know us <ArrowUpRight size={16}/></Link></div></div>
    </section>

    <section className="bg-[#151515] py-28 text-white md:py-32">
      <div className="container"><div className="flex flex-col justify-between gap-8 md:flex-row md:items-end"><div><span className="eyebrow !text-[#ff646b]">What we do</span><h2 className="section-title mt-6 max-w-2xl">The right work.<br/><span className="text-white/40">In the right order.</span></h2></div><p className="max-w-sm text-sm leading-7 text-white/55">A connected set of services designed to solve real business problems, not simply fill a checklist.</p></div>
        <div className="mt-16 grid gap-x-12 md:grid-cols-2">{services.map(item => <div key={item.number} className="card-line group grid grid-cols-[54px_1fr_24px] gap-4 py-8"><span className="pt-1 text-xs text-white/35">{item.number}</span><div><item.icon className="mb-5 text-[#ff646b]" size={24}/><h3 className="text-xl font-bold tracking-tight">{item.title}</h3><p className="mt-3 max-w-sm text-sm leading-7 text-white/50">{item.text}</p></div><ArrowUpRight className="text-white/40 transition group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#ff646b]"/></div>)}</div>
        <Link href="/services" className="btn btn-red mt-10">View all services <ArrowUpRight size={16}/></Link>
      </div>
    </section>

    <section className="container py-28 md:py-36">
      <div className="grid items-center gap-14 md:grid-cols-2">
        <div className="relative min-h-[430px] overflow-hidden bg-[#f7f5f1] p-8 md:p-12"><div className="absolute -right-20 -top-20 h-80 w-80 rounded-full border border-[#e5232d]/25"/><div className="absolute -right-6 top-10 h-64 w-64 rounded-full border border-[#e5232d]/25"/><div className="relative z-10 flex h-full min-h-[330px] flex-col justify-between"><Sparkles className="text-[#e5232d]" size={28}/><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#e5232d]">From challenge to opportunity</p><p className="mt-4 max-w-sm text-4xl font-black leading-[1.04] tracking-[-.06em]">Better questions.<br/>Sharper outcomes.</p></div><p className="text-xs text-neutral-400">ADEROVA / THINK FORWARD</p></div></div>
        <div><span className="eyebrow">How we work</span><h2 className="section-title mt-6">Less guesswork.<br/>More <span className="text-[#e5232d]">forward motion.</span></h2><div className="mt-9 grid gap-6">{["Understand the real problem before choosing a solution.", "Build around the people who will use and buy from you.", "Measure what matters and keep improving what works."].map((x,i)=><div key={x} className="flex gap-4"><span className="grid h-7 w-7 shrink-0 place-items-center bg-[#f7f5f1] text-[#e5232d]"><Check size={15}/></span><p className="text-sm leading-7 text-neutral-600">{x}</p></div>)}</div><Link href="/contact" className="btn btn-dark mt-10">Discuss your goals <ArrowUpRight size={16}/></Link></div>
      </div>
    </section>

    <section className="bg-[#e5232d] py-24 text-white md:py-32"><div className="container grid gap-10 md:grid-cols-[1fr_auto] md:items-end"><div><span className="text-[11px] font-extrabold uppercase tracking-[.2em] text-white/65">Your next chapter starts here</span><h2 className="mt-6 max-w-3xl text-5xl font-black leading-[.98] tracking-[-.07em] md:text-7xl">Have a big goal?<br/>Let’s give it a plan.</h2></div><Link href="/contact" className="btn bg-white text-[#151515]">Start a conversation <ArrowUpRight size={17}/></Link></div></section>
  </>;
}