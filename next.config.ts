import type { NextConfig } from "next";

/**
 * Security headers.
 * EMBED_ALLOWED_ORIGINS: space-separated origins allowed to embed this site in an <iframe>
 *   (e.g. "https://www.mako-bouzu.com"). Unset = no site may embed it.
 */
// The artist's portfolio may always embed the work; EMBED_ALLOWED_ORIGINS adds more.
const origins = ["https://www.mako-bouzu.com", "https://mako-bouzu.com", ...(process.env.EMBED_ALLOWED_ORIGINS ?? "").split(/[\s,]+/).filter(Boolean)];
const frameAncestors = origins.length ? `'self' ${origins.join(" ")}` : "'self'";

// The browser only talks to this site's own /api routes; image generation and inspection happen on the server.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${frameAncestors}`,
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // native image library: every generated picture is re-encoded to a 768 px JPEG on the server
  serverExternalPackages: ["sharp"],
  // Field-guide pictures: resized and cached at the edge (see imgSrc in src/lib/client.ts)
  images: {
    localPatterns: [{ pathname: "/api/img/**" }],
    formats: ["image/webp"],
    minimumCacheTTL: 3600,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
