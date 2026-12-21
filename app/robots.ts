import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://aderova.online";
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/portal/", "/client/"] },
    sitemap: `${base}/sitemap.xml`
  };
}
