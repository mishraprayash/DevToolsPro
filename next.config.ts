import type { NextConfig } from "next";
import pkg from "./package.json";

// The service worker and its generated precache list must never be served from
// the HTTP cache, or browsers would keep running a stale worker after deploys.
const noCacheHeaders = [
  { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
  { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
];

const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://inputtools.google.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: cspDirectives },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  env: {
    // Bumped by release-please on every release; shown in the footer.
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  serverExternalPackages: ['curlconverter', 'tree-sitter-bash', 'web-tree-sitter'],
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/sw.js',
        headers: [...noCacheHeaders, { key: 'Service-Worker-Allowed', value: '/' }],
      },
      { source: '/sw-precache.js', headers: noCacheHeaders },
      {
        // Self-hosted preview frameworks are loaded by the HTML sandbox, which has an
        // opaque origin (sandbox="allow-scripts"), so its font requests are cross-origin.
        source: '/vendor/:path*',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },
    ];
  },
};

export default nextConfig;
