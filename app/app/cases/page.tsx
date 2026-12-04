import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import StatusChip from '@/components/ui/StatusChip';
import { redirect } from 'next/navigation';
import type { Project, ProcessInstanceWorkflowMeta, ProjectWorkflowMeta } from '@/lib/types/database';
import { requireTenantContext } from '@/lib/tenant/server';

export default async function CasesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }
  const { tenantId } = await requireTenantContext(user.id);

  // Get all cases
  const { data: allCases } = await supabase
    .from('process_instance')
    .select(`
      *,
      project:parent_project_id(*)
    `)
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  // Filter cases where user is involved (or show all for demo)
  const cases = (allCases || []).filter(c => {
    const project = c.project as unknown as Project;
    const projectMeta = (project?.other as ProjectWorkflowMeta) || {};
    return (
      projectMeta.applicant_user_id === user.id ||
      projectMeta.analyst_user_id === user.id ||
      projectMeta.approver_user_id === user.id ||
      !projectMeta.applicant_user_id // Include unassigned cases
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-ink">Cases</h1>
          <p className="text-base-dark mt-1">All environmental review cases</p>
        </div>
        <Link
          href="/case/new"
          className="inline-flex items-center px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Case
        </Link>
      </div>

      {cases.length === 0 ? (
        <div className="bg-white rounded-lg border border-base-lighter p-12 text-center">
          <svg className="mx-auto h-12 w-12 text-base" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-ink">No cases yet</h3>
          <p className="mt-2 text-base-dark">Get started by creating a new case.</p>
          <Link
            href="/case/new"
            className="mt-4 inline-flex items-center px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark"
          >
            Create your first case
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-base-lighter overflow-hidden">
          <table className="min-w-full divide-y divide-base-lighter">
            <thead className="bg-gray-2">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-base-dark uppercase tracking-wider">
                  Project
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-base-dark uppercase tracking-wider">
                  Stage
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-base-dark uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-base-dark uppercase tracking-wider">
                  Started
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-base-dark uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-base-lighter">
              {cases.map((c) => {
                const project = c.project as unknown as Project;
                const meta = c.other as ProcessInstanceWorkflowMeta;

                return (
                  <tr key={c.id} className="hover:bg-base-lightest">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-ink">
                        {project?.title || 'Untitled Project'}
                      </div>
                      <div className="text-sm text-base-dark">
                        {project?.description?.substring(0, 50) || 'No description'}
                        {project?.description && project.description.length > 50 ? '...' : ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-ink">{c.stage || 'Getting started'}</div>
                      <div className="text-sm text-base-dark">Step {meta?.current_step || 1} of 5</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusChip status={c.status || 'draft'} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-base-dark">
                      {c.start_date
                        ? new Date(c.start_date).toLocaleDateString()
                        : new Date(c.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Link href={`/case/${c.id}`} className="text-primary hover:text-primary-dark">
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
