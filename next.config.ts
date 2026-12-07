import type { NextConfig } from "next";

// The CSP allows Supabase cloud (*.supabase.co) by default. A deployment whose
// Supabase lives elsewhere (the local stack in dev at http://127.0.0.1:54321, a
// self-hosted one such as https://db.superp.app) must allow that origin too, or
// the browser blocks every call to it ("Failed to fetch" on sign-in).
const supabaseUrl = (() => {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return u.hostname.endsWith(".supabase.co") ? null : u;
  } catch {
    return null;
  }
})();
const ownSupabase = supabaseUrl ? ` ${supabaseUrl.origin} ${supabaseUrl.origin.replace(/^http/, "ws")}` : "";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // geolocation=(self): allow the app's OWN origin to use the browser
  // geolocation API (attendance geofence / require_location depends on it);
  // third-party iframes stay blocked. "geolocation=()" disabled it for
  // everyone — including us — which broke clock in/out.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // app.hayform.com: the WhatsApp chat launcher on the superp.app landing page
      // (its script, the form it opens in an iframe, and the calls it makes).
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://app.hayform.com",
      "frame-src 'self' https://app.hayform.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      `img-src 'self' data: blob: https://*.supabase.co${ownSupabase}`,
      `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://app.envoy.mekari.com https://envoy.mekari.com https://app.hayform.com${ownSupabase}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["machitori.local"],
  compress: true,
  images: {
    // In development the local Supabase serves photos from 127.0.0.1, which the
    // image optimizer refuses as a private address (Next 16). Production photos
    // come from public hosts, so it stays off there.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      ...(supabaseUrl
        ? [
            {
              protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
              hostname: supabaseUrl.hostname,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
    ],
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    staleTimes: { dynamic: 30, static: 180 },
    // A booking's transfer proof goes up through a server action (photos are
    // shrunk in the browser first; a PDF can be up to 3.5 MB).
    serverActions: { bodySizeLimit: "4mb" },
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: securityHeaders,
    },
  ],
};

export default nextConfig;
