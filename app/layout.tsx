import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PwaRegister } from "@/components/pwa-register";
import { ChatLauncher } from "@/components/chat-launcher";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aderovadigital.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Aderova Digital | Digital Growth, Built with Intention", template: "%s | Aderova Digital" },
  description: "Aderova Digital helps ambitious businesses build stronger digital experiences, reach the right customers and turn attention into measurable growth.",
  applicationName: "Aderova Digital",
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "Aderova Digital",
    title: "Aderova Digital | Digital Growth, Built with Intention",
    description: "Digital experiences and growth systems for businesses ready for what comes next.",
    url: siteUrl
  },
  twitter: {
    card: "summary_large_image",
    title: "Aderova Digital",
    description: "Digital experiences and growth systems for ambitious businesses."
  },
  robots: { index: true, follow: true }
};

export const viewport: Viewport = {
  themeColor: "#E5232D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaRegister />
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
        <ChatLauncher />
      </body>
    </html>
  );
}