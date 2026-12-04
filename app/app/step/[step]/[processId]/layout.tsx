import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import DashboardLayout from '@/components/layout/DashboardLayout';
import CaseSideNav from '@/components/workflow/CaseSideNav';
import { requireTenantContext } from '@/lib/tenant/server';
import type { Project, ProcessInstanceWorkflowMeta } from '@/lib/types/database';

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ step: string; processId: string }>;
}) {
  const { step, processId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }
  const { tenantId } = await requireTenantContext(user.id);

  const { data: processInstance } = await supabase
    .from('process_instance')
    .select('id, status, other, project:parent_project_id(title)')
    .eq('id', parseInt(processId))
    .eq('tenant_id', tenantId)
    .single();

  const project = processInstance?.project as unknown as Pick<Project, 'title'> | null;
  const meta = processInstance?.other as ProcessInstanceWorkflowMeta | undefined;

  return (
    <DashboardLayout user={{ id: user.id, email: user.email }} tenantId={tenantId}>
      {processInstance ? (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <aside>
            <CaseSideNav
              processId={processInstance.id}
              caseTitle={project?.title || 'Untitled project'}
              currentStep={meta?.current_step || 2}
              active={parseInt(step)}
              completed={processInstance.status === 'completed'}
            />
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      ) : (
        children
      )}
    </DashboardLayout>
  );
}
