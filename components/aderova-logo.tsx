"use client";
import Link from "next/link";
type LogoProps = { compact?: boolean; light?: boolean; className?: string };
export function AderovaLogo({ compact = false, light = false, className = "" }: LogoProps) {
  const ink = light ? "#FFFFFF" : "#171717";
  return <Link href="/" aria-label="Aderova Digital home" className={"inline-flex items-center gap-3 " + className}>
    <svg aria-hidden="true" viewBox="0 0 64 64" className="h-10 w-10 shrink-0">
      <path d="M5 54 25.2 10.5c1.8-3.9 7.5-3.9 9.3 0L54 54H40.8L29.8 29.4 19 54H5Z" fill={ink}/>
      <path d="M4 54c11.8-15.1 27.8-24.8 55.8-28.1C42.5 34.8 27.2 44.4 17.5 54H4Z" fill="#D91F2A"/>
    </svg>
    {!compact && <span className="flex flex-col leading-none">
      <span className={"text-[17px] font-black tracking-[-.065em] " + (light ? "text-white" : "text-[#171717]")}>ADEROVA</span>
      <span className="mt-[5px] text-[9px] font-bold tracking-[.36em] text-[#D91F2A]">DIGITAL</span>
    </span>}
  </Link>;
}
