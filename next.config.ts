import type { NextConfig } from "next";

// React's dev build needs eval() for its debugging tools; production never does.
const scriptSrc =
  process.env.NODE_ENV === "production"
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";

const nextConfig: NextConfig = {
  // Tests build into their own folder so they never replace the build a running server is using.
  distDir: process.env.DUO_DIST_DIR || ".next",
  poweredByHeader: false,
  experimental: { proxyClientMaxBodySize: 64 * 1024 },
  async headers() {
    const securityHeaders = [
      {
        key: "Content-Security-Policy",
        value:
          `default-src 'self'; ${scriptSrc}; ` +
          "style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
          "font-src 'self'; connect-src 'self'; frame-ancestors 'none'; " +
          "base-uri 'none'; form-action 'self'; object-src 'none'",
      },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ...(process.env.NODE_ENV === "production"
        ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
        : []),
    ];
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
