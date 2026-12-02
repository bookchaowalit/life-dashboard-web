import SaasClient from '@/modules/saas/client';
import { requirePageOwner } from '@/lib/page-auth';

import '@/modules/saas/module.css';

export const metadata = { title: 'SaaS ฟรี' };

export default async function Page() {
  await requirePageOwner();
  return (
    <div className="m-saas">
      <SaasClient />
    </div>
  );
}
