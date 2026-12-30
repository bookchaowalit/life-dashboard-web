import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { authorizeOwner, SESSION_COOKIE } from './auth';
import { isPageOpen, wakeCells } from './cells/wake';

export async function requirePageOwner() {
  const requestHeaders = await headers();
  const jar = await cookies();
  const session = await authorizeOwner({ method: 'GET', headers: new Headers(requestHeaders) }, jar.get(SESSION_COOKIE)?.value, process.env);
  if (!session) redirect('/login');
  if (isPageOpen(requestHeaders)) after(wakeCells(process.env)); // starts now, and the page does not wait for it
  return session;
}
