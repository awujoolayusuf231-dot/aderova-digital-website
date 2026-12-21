import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_SITE_URL || "https://aderova.online";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/services", "/work", "/about", "/insights", "/contact"].map(path => ({
    url: base + path,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7
  }));
}
