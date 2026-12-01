import { NextResponse } from 'next/server';
import { authReadiness, serviceSigningKey, SIGNED_SERVICES } from '@/lib/auth';
import { BACKENDS, resolveOrigin } from '@/lib/backends';

export const runtime = 'nodejs';
export async function GET() {
  const env = { ...process.env, NODE_ENV: 'production' };
  const auth = authReadiness(process.env);
  const keyReady = !!(await serviceSigningKey(process.env));
  const services: { name: string; status: 'configured' | 'unavailable' }[] = [];
  const optionalServices: typeof services = [];
  for (const [name, policy] of Object.entries(SIGNED_SERVICES)) {
    const backend = BACKENDS[name];
    const status = keyReady && backend && resolveOrigin(backend, env).ok ? 'configured' : 'unavailable';
    (policy.readiness === 'required' ? services : optionalServices).push({ name, status });
  }
  const ready = auth.ready && keyReady && services.every((s) => s.status === 'configured');
  return NextResponse.json({ status: ready ? 'ready' : 'configuration_required', authentication: auth,
    checks: [{ name: 'SOLO_WEB_SERVICE_PRIVATE_KEY', status: keyReady ? 'configured' : 'missing_or_invalid' }],
    services, optionalServices,
    pendingServices: ['today', 'cloud', 'production'].map((name) => ({ name, status: 'service_auth_unavailable' })),
  }, { status: ready ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
