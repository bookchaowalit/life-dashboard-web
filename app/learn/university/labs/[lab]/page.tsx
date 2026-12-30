import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { requirePageOwner } from '@/lib/page-auth';
import { Shell } from '@/modules/cells/ui';
import { labOf } from '@/modules/university/labs/catalog';
import { Lab } from '@/modules/university/labs/lab';
import { LabFrame } from '@/modules/university/view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'ห้องทดลอง' };

export default async function Page({ params }: { params: Promise<{ lab: string }> }) {
  await requirePageOwner();
  const lab = labOf((await params).lab);
  if (!lab) notFound();
  return (
    <Shell title={lab.title} subtitle={lab.intro}>
      <LabFrame lab={lab}><Lab id={lab.id} title={lab.title} /></LabFrame>
    </Shell>
  );
}
