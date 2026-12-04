import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import StatusChip from '@/components/ui/StatusChip';
import { stepName, handoffText, formatCaseDate } from '@/lib/workflow/stepNames';
import { getRoleName } from '@/lib/workflow/engine';
import { requireTenantContext } from '@/lib/tenant/server';
import type { ProcessInstance, Project, CaseEventWorkflowMeta, ProcessInstanceWorkflowMeta, ProjectWorkflowMeta } from '@/lib/types/database';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }
  const { tenantId } = await requireTenantContext(user.id);

  // Get user's role assignments
  const { data: assignments } = await supabase
    .from('user_assignments')
    .select('user_role')
    .eq('tenant_id', tenantId)
    .eq('user_id', user.id);

  const roleIds = assignments?.map(a => a.user_role) || [];

  // Get pending tasks assigned to user
  const { data: allTasks } = await supabase
    .from('case_event')
    .select(`
      *,
      process_instance:parent_process_id(
        *,
        project:parent_project_id(*)
      )
    `)
    .eq('tenant_id', tenantId)
    .eq('type', 'task')
    .in('status', ['pending', 'in progress'])
    .order('created_at', { ascending: false });

  // Filter tasks for this user
  const tasks = (allTasks || []).filter(task => {
    const meta = task.other as CaseEventWorkflowMeta;
    return (
      task.assigned_entity === user.id ||
      (meta?.assigned_user_id === user.id) ||
      (meta?.assigned_role_id && roleIds.includes(meta.assigned_role_id))
    );
  });

  // Get user's cases (where they are applicant or assigned)
  const { data: allCases } = await supabase
    .from('process_instance')
    .select(`
      *,
      project:parent_project_id(*)
    `)
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(20);

  // Filter cases where user is involved
  const cases = (allCases || []).filter(c => {
    const project = c.project as unknown as Project;
    const projectMeta = (project?.other as ProjectWorkflowMeta) || {};
    return (
      projectMeta.applicant_user_id === user.id ||
      projectMeta.analyst_user_id === user.id ||
      projectMeta.approver_user_id === user.id
    );
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center bg-white shadow-card rounded-lg p-6 border-t-8 border-primary">
        <div>
          <h1 className="text-2xl font-bold text-ink">Dashboard</h1>
          <p className="text-base-dark mt-1">Your tasks and cases, and who has each one now.</p>
          {roleIds.length > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-sm text-base-dark">Your roles:</span>
              {roleIds.map((roleId) => (
                <span
                  key={roleId}
                  className="inline-flex items-center px-2 py-0.5 rounded-sm border border-primary-light text-xs font-bold uppercase tracking-wide bg-primary-lighter text-primary-dark"
                >
                  {getRoleName(roleId as number)}
                </span>
              ))}
            </div>
          )}
          {roleIds.length === 0 && (
            <p className="mt-2 text-sm text-ink">
              No roles assigned. Contact your administrator to get access to tasks.
            </p>
          )}
        </div>
        <Link
          href="/case/new"
          className="inline-flex items-center px-4 py-2 bg-primary text-white font-bold rounded-md hover:bg-primary-dark"
        >
          <svg aria-hidden="true" className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New case
        </Link>
      </div>

      {/* My Tasks Section */}
      <section>
        <h2 className="text-lg font-bold text-ink mb-4">My tasks</h2>
        {tasks.length === 0 ? (
          <div className="bg-white rounded-lg border border-base-lighter p-8 text-center">
            <svg className="mx-auto h-12 w-12 text-base" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <p className="mt-4 text-base-dark">No pending tasks. You&apos;re all caught up!</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-base-lighter shadow-card overflow-x-auto">
            <table className="min-w-full divide-y divide-base-lighter">
              <thead className="bg-base-lightest">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-ink uppercase tracking-wider">
                    Task
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-ink uppercase tracking-wider">
                    Case
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-ink uppercase tracking-wider">
                    Step
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-ink uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-ink uppercase tracking-wider">
                    Created
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-ink uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-base-lighter">
                {tasks.map((task) => {
                  const processInstance = task.process_instance as unknown as ProcessInstance & { project: Project };
                  const project = processInstance?.project;
                  const meta = task.other as CaseEventWorkflowMeta;

                  return (
                    <tr key={task.id} className="hover:bg-base-lightest">
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-ink">{task.name}</div>
                        <div className="text-sm text-base-dark">{task.description}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-ink">{project?.title || 'Untitled Project'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-ink">{meta?.step_number ? `${meta.step_number}. ${stepName(meta.step_number)}` : '-'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <StatusChip status={task.status || 'pending'} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-base-dark">
                        {new Date(task.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <Link
                          href={`/step/${meta?.step_number || 2}/${processInstance?.id}`}
                          className="text-primary hover:text-primary-dark"
                        >
                          Go to task
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* My Cases Section */}
      <section>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-ink">My cases</h2>
          <Link href="/cases" className="text-sm text-primary hover:text-primary-dark">
            View all
          </Link>
        </div>
        {cases.length === 0 ? (
          <div className="bg-white rounded-lg border border-base-lighter p-8 text-center">
            <svg className="mx-auto h-12 w-12 text-base" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p className="mt-4 text-base-dark">No cases yet.</p>
            <Link
              href="/case/new"
              className="mt-4 inline-flex items-center px-4 py-2 text-sm text-primary hover:text-primary-dark"
            >
              Start your first case
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-base-lighter shadow-card overflow-x-auto">
            <table className="min-w-full divide-y divide-base-lighter">
              <caption className="sr-only">Cases you started or are assigned to</caption>
              <thead className="bg-base-lightest">
                <tr>
                  {['Case', 'Current step', 'With', 'Status', 'Started'].map((h) => (
                    <th key={h} scope="col" className="px-6 py-3 text-left text-xs font-bold text-ink uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-base-lighter">
                {cases.slice(0, 10).map((c) => {
                  const project = c.project as unknown as Project;
                  const meta = c.other as ProcessInstanceWorkflowMeta;
                  const step = meta?.current_step || 1;
                  return (
                    <tr key={c.id} className="hover:bg-base-lightest">
                      <td className="px-6 py-4">
                        <Link href={`/case/${c.id}`} className="font-bold text-primary underline hover:text-primary-dark">
                          {project?.title || 'Untitled project'}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-sm text-ink">{step > 5 ? 'Complete' : `${step}. ${stepName(step)}`}</td>
                      <td className="px-6 py-4 text-sm text-ink">{handoffText(step, c.status).holder}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <StatusChip status={c.status || 'draft'} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-base-dark">
                        {formatCaseDate(c.start_date || c.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
