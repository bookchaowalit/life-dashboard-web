import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['@sentry/server-runtime-injection'],
  turbopack: { root: process.cwd() },
};

export default config;
