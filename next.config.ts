import type { NextConfig } from 'next';

// Sent on every path. Nothing frames this site (no iframe, embed or object in the repository), so
// frame-ancestors 'none' costs nothing. No script or connect rules are set on purpose: sign-in, the consent
// banner, PostHog and Sentry keep working as before.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];

// File names in public/fonts hold a content hash (app/fonts.css).
const FONT_CACHE = {
  source: '/fonts/:file*',
  headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
};

const config: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['@sentry/server-runtime-injection'],
  turbopack: { root: process.cwd() },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }, FONT_CACHE];
  },
};

export default config;
