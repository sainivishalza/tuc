import { contentSecurityPolicy, strictTrialPolicy, PRIVATE_AREAS } from "./lib/csp.mjs";
import { oldSiteRedirects } from "./lib/oldSite.mjs";

// Only this project's storage and database, not every Supabase site. The wildcard is only for a build without settings.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : "*.supabase.co";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    // Every uploaded photo (supplier docs/gallery, product images, theme
    // logo, testimonial logos) lives in Supabase Storage's public bucket,
    // not this app's own origin — next/image refuses to optimize a remote
    // host unless it's explicitly allow-listed here.
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost,
        pathname: "/storage/v1/object/public/**",
      },
      {
        // The site logo (theme.logo_url) is served from this app's own
        // public/ directory rather than Supabase Storage, but is stored
        // as an absolute URL so the edge-rendered favicon (app/icon.tsx)
        // can fetch it outside of next/image's loader — allow-list it
        // explicitly rather than relying on same-origin being implicit.
        protocol: "https",
        hostname: "theuniquechoice.com",
        pathname: "/branding/**",
      },
    ],
  },
  // pdfkit loads its font metrics via fs.readFileSync at runtime using
  // paths relative to its own package directory — bundling it into the
  // webpack graph breaks that resolution, so it must run as a plain
  // Node require() instead.
  // exceljs brings unzipper, which names an S3 package it only needs for S3 files. Loaded as a plain require(),
  // that line never runs; bundled, webpack fails the whole build over it.
  serverExternalPackages: ["pdfkit", "exceljs", "unzipper"],
  experimental: {
    // There is no single root layout (each language sets its own <html lang>), so the 404 page brings its own.
    globalNotFound: true,
    serverActions: {
      // Default is 1MB — too small for a phone-camera proof-of-delivery
      // photo or a packing list with many rows. Bounded rather than
      // unlimited since this still guards against excessive-resource-use
      // requests; both upload actions are admin-only anyway.
      bodySizeLimit: "10mb",
    },
  },
  async redirects() {
    return [
      // One address for the site. First, so a www visit moves over before anything else; the query is kept by Next.
      { source: "/:path*", has: [{ type: "host", value: "www.theuniquechoice.com" }], destination: "https://theuniquechoice.com/:path*", permanent: true },
      { source: "/", destination: "/en", permanent: false },
      ...oldSiteRedirects,
    ];
  },
  async headers() {
    // Public pages are built ahead of time, so their inline scripts cannot carry a one-time code and need
    // 'unsafe-inline'. Signed-in areas get the strict rule from proxy.ts instead.
    const csp = contentSecurityPolicy(supabaseHost, "'unsafe-inline'", true);

    return [
      {
        source: "/:path*",
        headers: [
          // Blocks the site (admin login included) from being embedded in
          // an iframe on another domain — the standard clickjacking defense.
          { key: "X-Frame-Options", value: "DENY" },
          // Stops browsers from guessing a response's content type based on
          // its content rather than its declared Content-Type header.
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Forces HTTPS for two years including subdomains — Hostinger
          // already redirects http->https, this makes browsers skip that
          // redirect entirely (and refuse to fall back to plain HTTP) on
          // every repeat visit.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Isolates this site's window from cross-origin popups/openers
          // (mitigates Spectre-class and tabnabbing-style attacks) without
          // touching how other origins can fetch this site's own
          // resources — unlike Cross-Origin-Resource-Policy, which would
          // also block social platforms (WhatsApp/Facebook/Twitter) from
          // fetching /opengraph-image for link-preview cards, so that one
          // is deliberately left unset.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        source: `/((?!(?:${PRIVATE_AREAS.join("|")})(?:/|$)).*)`,
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Content-Security-Policy-Report-Only", value: strictTrialPolicy(supabaseHost) },
        ],
      },
    ];
  },
};

export default nextConfig;
