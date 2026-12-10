import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Pages behind sign-in have nothing to show in search results.
    rules: { userAgent: "*", allow: "/", disallow: ["/auth/", "/welcome", "/workout", "/stats", "/admin"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
