import type { NextConfig } from 'next';

// Sent on every path. Nothing frames this site (no iframe, embed or object in the repository), so
// frame-ancestors 'none' costs nothing. No script or connect rules are set on purpose: sign-in, the consent
// banner, PostHog and Sentry keep working as before.
const baseHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];
// A header set here replaces the one a route handler sends, so the routes with stricter values of their own are
// left out: the sign-in redirects send no-referrer, and the /api/<service>/ proxy sets its own CSP (route.ts).
const referrerPolicy = {
  source: '/((?!api/auth/(?:login|callback|logout)$).*)',
  headers: [{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }],
};
const framePolicy = {
  // The proxy serves /api/<service>/<path>: a bare /api/<service> is an ordinary 404 page and gets the ban here.
  source: '/((?!api/(?!auth/|health$|owner/)[^/]+/.).*)',
  headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }],
};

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
    return [{ source: '/:path*', headers: baseHeaders }, referrerPolicy, framePolicy, FONT_CACHE];
  },
};

export default config;
