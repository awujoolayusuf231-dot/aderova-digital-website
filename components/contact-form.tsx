"use client";
import { useState } from "react";
import { ArrowUpRight, LoaderCircle } from "lucide-react";

const initial = { name:"", email:"", phone:"", company:"", businessWebsite:"", country:"", service:"", budget:"", message:"", consent:false, website:"" };
export function ContactForm() {
  const [form,setForm] = useState(initial);
  const [status,setStatus] = useState<"idle"|"loading"|"success"|"error">("idle");
  const [notice,setNotice] = useState("");
  function change(key: keyof typeof initial, value: string | boolean) { setForm(current => ({...current,[key]:value})); }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setStatus("loading"); setNotice("");
    try {
      const response = await fetch("/api/leads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error || "We could not submit your enquiry.");
      setStatus("success"); setNotice("Thank you. Your enquiry has been received."); setForm(initial);
    } catch(error) { setStatus("error"); setNotice(error instanceof Error ? error.message : "Something went wrong. Please try again."); }
  }
  const field = "mt-2 w-full border border-black/15 bg-white px-4 py-3.5 text-sm outline-none transition placeholder:text-neutral-400 focus:border-[#D91F2A]";
  return <form onSubmit={submit} className="border border-black/10 p-6 md:p-9">
    <div className="grid gap-6 sm:grid-cols-2">
      <label className="text-xs font-bold">Your name *<input required autoComplete="name" maxLength={100} className={field} value={form.name} onChange={e=>change("name",e.target.value)} placeholder="Full name"/></label>
      <label className="text-xs font-bold">Work email *<input required type="email" autoComplete="email" maxLength={254} className={field} value={form.email} onChange={e=>change("email",e.target.value)} placeholder="you@company.com"/></label>
      <label className="text-xs font-bold">Phone / WhatsApp (optional)<input type="tel" autoComplete="tel" maxLength={40} className={field} value={form.phone} onChange={e=>change("phone",e.target.value)} placeholder="+234..."/></label>
      <label className="text-xs font-bold">Business / organisation<input autoComplete="organization" maxLength={120} className={field} value={form.company} onChange={e=>change("company",e.target.value)} placeholder="Your business name"/></label>
      <label className="text-xs font-bold">Business website (optional)<input type="url" maxLength={300} className={field} value={form.businessWebsite} onChange={e=>change("businessWebsite",e.target.value)} placeholder="https://yourbusiness.com"/></label>
      <label className="text-xs font-bold">Country<input autoComplete="country-name" maxLength={80} className={field} value={form.country} onChange={e=>change("country",e.target.value)} placeholder="Where are you based?"/></label>
      <label className="text-xs font-bold">What do you need?<select className={field} value={form.service} onChange={e=>change("service",e.target.value)}><option value="">Choose a service</option><option>Website design & development</option><option>E-commerce development</option><option>Digital advertising</option><option>SEO & search visibility</option><option>Email marketing</option><option>Brand & creative design</option><option>Digital consulting / other</option><option>Not sure — help me decide</option></select></label>
      <label className="text-xs font-bold sm:col-span-2">Estimated project budget<select className={field} value={form.budget} onChange={e=>change("budget",e.target.value)}><option value="">Choose a range (optional)</option><option>Under ₦250,000</option><option>₦250,000 – ₦500,000</option><option>₦500,000 – ₦1,000,000</option><option>₦1,000,000 – ₦3,000,000</option><option>₦3,000,000+</option><option>Under $500</option><option>$500 – $1,500</option><option>$1,500 – $5,000</option><option>$5,000 – $10,000</option><option>$10,000+</option><option>Need guidance</option></select></label>
      <label className="text-xs font-bold sm:col-span-2">Tell us about your project *<textarea required minLength={15} maxLength={4000} rows={5} className={field+" resize-y"} value={form.message} onChange={e=>change("message",e.target.value)} placeholder="What are you trying to achieve? What is the challenge?"/></label>
      <div className="hidden" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={e=>change("website",e.target.value)}/></label></div>
      <label className="flex items-start gap-3 text-xs font-medium leading-6 text-neutral-600 sm:col-span-2"><input type="checkbox" required checked={form.consent} onChange={e=>change("consent",e.target.checked)} className="mt-1 h-4 w-4 accent-[#D91F2A]"/>I agree that Aderova Digital may contact me about this enquiry. I understand my details will be used to respond to my request.</label>
    </div>
    <button disabled={status==="loading"} className="btn btn-red mt-7 w-full disabled:cursor-wait disabled:opacity-60 sm:w-auto">{status==="loading" ? <>Sending <LoaderCircle className="animate-spin" size={16}/></> : <>Send project enquiry <ArrowUpRight size={16}/></>}</button>
    {notice && <p role="status" aria-live="polite" className={"mt-5 text-sm "+(status==="error"?"text-red-700":"text-green-700")}>{notice}</p>}
    <p className="mt-5 text-[11px] leading-5 text-neutral-400">Please do not include passwords, payment card details or other sensitive information in this form.</p>
  </form>;
}
