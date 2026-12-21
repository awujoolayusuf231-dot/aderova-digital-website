import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BookingWidget } from "@/components/booking-widget";

export const metadata: Metadata = {
  title: "Book a consultation",
  description: "Schedule a consultation with Aderova Digital to discuss your website, e-commerce, marketing or business systems."
};

export default function BookPage() {
  return <main className="min-h-[70vh] bg-[#f7f5f1] py-14 md:py-20">
    <div className="container mx-auto max-w-5xl px-4">
      <Link href="/contact" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-[#e5232d]"><ArrowLeft size={16}/> Back to contact</Link>
      <BookingWidget/>
    </div>
  </main>;
}
