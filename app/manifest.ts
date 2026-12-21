import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aderova Digital",
    short_name: "Aderova",
    description: "Digital experiences and growth systems for ambitious businesses.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#D91F2A",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" }
    ]
  };
}
