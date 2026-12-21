"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ChatLauncher } from "@/components/chat-launcher";

export function SiteChrome({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return <main>{children}</main>;
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      <ChatLauncher />
    </>
  );
}