"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ChatLauncher } from "@/components/chat-launcher";

export function SiteChrome() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return (
    <>
      <SiteHeader />
      <SiteFooter />
      <ChatLauncher />
    </>
  );
}