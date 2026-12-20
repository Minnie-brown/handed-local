import type { NextConfig } from "next";

const allowSearchEngines = process.env.ALLOW_SEARCH_ENGINES === "true";
const isDev = process.env.NODE_ENV !== "production";
const isProduction = process.env.VERCEL_ENV === "production";

// The one Supabase project this site talks to (falls back to any Supabase project).
let supabaseHost = "*.supabase.co";
try {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host;
} catch {}

// Vercel's preview toolbar, only on preview links (never on the live site).
const vercelLive = isProduction ? "" : " https://vercel.live";

/**
 * Content Security Policy: the browser only loads scripts, frames and data from
 * this site, Supabase (accounts and data) and Stripe (card form). Anything a bad
 * actor manages to sneak into a page can't load code from elsewhere or send data out.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://js.stripe.com${vercelLive}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://${supabaseHost} https://*.stripe.com${vercelLive} https://vercel.com`,
  "font-src 'self' data:",
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://api.stripe.com https://*.stripe.com${vercelLive}${vercelLive ? " wss://ws-us3.pusher.com" : ""}`,
  `frame-src https://js.stripe.com https://hooks.stripe.com https://*.stripe.com${vercelLive}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Always use https, for two years, on handedlocal.com and its subdomains.
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
  // No other site can show Handed Local inside a frame (stops click-jacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Location is used for "Use my location"; camera for hand-off photos; card wallets for Stripe.
  { key: "Permissions-Policy", value: 'camera=(self), geolocation=(self), microphone=(), usb=(), payment=(self "https://js.stripe.com")' },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Account and money answers are never stored by shared computers or proxies.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // Tells search engines not to list any page or file while the site is private.
      ...(allowSearchEngines ? [] : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]),
    ];
  },
};

export default nextConfig;
