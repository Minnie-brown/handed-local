import type { MetadataRoute } from "next";
import { allowSearchEngines } from "@/lib/search";

export default function robots(): MetadataRoute.Robots {
  return allowSearchEngines
    ? { rules: { userAgent: "*", allow: "/", disallow: "/api/" } }
    : { rules: { userAgent: "*", disallow: "/" } };
}
