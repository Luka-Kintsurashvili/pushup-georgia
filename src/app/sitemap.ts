import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  // The other pages are kept out of Google, so a search for the name shows one link.
  return [{ url: SITE_URL, changeFrequency: "weekly", priority: 1 }];
}
