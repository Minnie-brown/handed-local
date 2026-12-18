import type { NextConfig } from "next";

const allowSearchEngines = process.env.ALLOW_SEARCH_ENGINES === "true";

const nextConfig: NextConfig = {
  async headers() {
    // Tells search engines not to list any page or file while the site is private.
    return allowSearchEngines
      ? []
      : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
