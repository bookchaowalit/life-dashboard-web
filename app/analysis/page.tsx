import { loadAnalysisProjects } from '@/lib/cells/analysis';
import { requirePageOwner } from '@/lib/page-auth';
import { Frame } from '@/modules/analysis/frame';
import { ProjectList } from '@/modules/analysis/views';
import { Gate } from '@/modules/cells/ui';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'วิเคราะห์และออกแบบระบบ (BA/SA)' };

export default async function Page() {
  await requirePageOwner();
  const result = await loadAnalysisProjects(process.env);
  return (
    <Frame title="วิเคราะห์และออกแบบระบบ (BA/SA)" subtitle="ความต้องการ แบบระบบ แผนภาพ และการอนุมัติของทุกโปรเจกต์ในที่เดียว">
      <Gate result={result}>{(projects) => <ProjectList projects={projects} />}</Gate>
    </Frame>
  );
}
