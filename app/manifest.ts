import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Festie Bestie",
    short_name: "Festie Bestie",
    description: "Your ultimate festival companion",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0f",
    theme_color: "#e8197d",
    id: "/",
    scope: "/",
    orientation: "any",
    categories: ["music", "social", "lifestyle"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
