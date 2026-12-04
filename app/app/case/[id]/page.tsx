import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import StatusChip from '@/components/ui/StatusChip';
import { stepName, handoffText } from '@/lib/workflow/stepNames';
import CaseSideNav from '@/components/workflow/CaseSideNav';
import type { ProcessInstanceWorkflowMeta, CaseEventWorkflowMeta, DocumentWorkflowMeta } from '@/lib/types/database';
import { requireTenantContext } from '@/lib/tenant/server';

export default async function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab = 'overview' } = await searchParams;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }
  const { tenantId } = await requireTenantContext(user.id);

  // Get process instance with project
  const { data: processInstance, error } = await supabase
    .from('process_instance')
    .select(`
      *,
      project:parent_project_id(*)
    `)
    .eq('id', parseInt(id))
    .eq('tenant_id', tenantId)
    .single();

  if (error || !processInstance) {
    notFound();
  }

  const project = processInstance.project;
  const meta = processInstance.other as ProcessInstanceWorkflowMeta;
  const currentStep = meta?.current_step || 2;

  // Get tasks for this case
  const { data: tasks } = await supabase
    .from('case_event')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('parent_process_id', parseInt(id))
    .eq('type', 'task')
    .order('created_at', { ascending: false });

  // Get documents for this case
  const { data: documents } = await supabase
    .from('document')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('parent_process_id', parseInt(id))
    .order('created_at', { ascending: false });

  const tabs = [
    { id: 'overview', name: 'Overview' },
    { id: 'tasks', name: 'Tasks' },
    { id: 'documents', name: 'Documents' },
  ];

  const handoff = handoffText(currentStep, processInstance.status);

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <aside>
        <CaseSideNav
          processId={id}
          caseTitle={project?.title || 'Untitled project'}
          currentStep={currentStep}
          active="overview"
          completed={processInstance.status === 'completed'}
        />
      </aside>
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="bg-white rounded-lg border border-base-lighter p-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-ink">
              {project?.title || 'Untitled Project'}
            </h1>
            <p className="text-base-dark mt-1">{processInstance.stage}</p>
          </div>
          <StatusChip status={processInstance.status || 'draft'} />
        </div>

        {/* Hand-off status: who has the case and what happens next */}
        <div className="mt-6 grid gap-4 border-l-8 border-info bg-info-lighter p-4 sm:grid-cols-[auto_1fr]" role="status">
          <svg className="h-6 w-6 text-ink" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z" />
          </svg>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-bold text-ink">With</dt>
              <dd className="text-ink">{handoff.holder}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-ink">Current step</dt>
              <dd className="text-ink">{currentStep > 5 ? 'Complete' : stepName(currentStep)}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-ink">What happens next</dt>
              <dd className="text-ink">{handoff.next}</dd>
            </div>
          </dl>
        </div>

        {/* Quick action */}
        {currentStep <= 5 && (
          <div className="mt-6">
            <Link
              href={`/step/${currentStep}/${id}`}
              className="inline-flex items-center px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark"
            >
              Continue to {stepName(currentStep)}
              <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-base-lighter">
        <nav aria-label="Case sections" className="-mb-px flex space-x-8">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/case/${id}?tab=${t.id}`}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                tab === t.id
                  ? 'border-primary text-primary font-bold'
                  : 'border-transparent text-base-dark hover:text-ink hover:border-base-light'
              }`}
            >
              {t.name}
            </Link>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-lg border border-base-lighter p-6">
        {tab === 'overview' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-ink mb-4">Project information</h3>
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-medium text-base-dark">Title</dt>
                  <dd className="mt-1 text-sm text-ink">{project?.title || '-'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Status</dt>
                  <dd className="mt-1 text-sm text-ink">{project?.current_status || '-'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Description</dt>
                  <dd className="mt-1 text-sm text-ink">{project?.description || '-'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Lead Agency</dt>
                  <dd className="mt-1 text-sm text-ink">{project?.lead_agency || '-'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Sector</dt>
                  <dd className="mt-1 text-sm text-ink">{project?.sector || '-'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Location</dt>
                  <dd className="mt-1 text-sm text-ink">{project?.location_text || '-'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Start Date</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {processInstance.start_date
                      ? new Date(processInstance.start_date).toLocaleDateString()
                      : '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-base-dark">Current Step</dt>
                  <dd className="mt-1 text-sm text-ink">Step {currentStep} of 5</dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        {tab === 'tasks' && (
          <div>
            <h3 className="text-lg font-medium text-ink mb-4">Tasks</h3>
            {!tasks || tasks.length === 0 ? (
              <p className="text-base-dark">No tasks yet.</p>
            ) : (
              <div className="space-y-4">
                {tasks.map((task) => {
                  const taskMeta = task.other as CaseEventWorkflowMeta;
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between p-4 border border-base-lighter rounded-lg"
                    >
                      <div>
                        <div className="flex items-center space-x-3">
                          <span className="text-sm font-medium text-ink">{task.name}</span>
                          <StatusChip status={task.status || 'pending'} />
                        </div>
                        <p className="text-sm text-base-dark mt-1">{task.description}</p>
                        <p className="text-xs text-base mt-1">
                          Step {taskMeta?.step_number || '-'} •{' '}
                          {new Date(task.created_at).toLocaleString()}
                        </p>
                      </div>
                      {task.status !== 'completed' && (
                        <Link
                          href={`/step/${taskMeta?.step_number || 2}/${id}`}
                          className="text-sm text-primary hover:text-primary-dark"
                        >
                          Go to task
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'documents' && (
          <div>
            <h3 className="text-lg font-medium text-ink mb-4">Documents</h3>
            {!documents || documents.length === 0 ? (
              <p className="text-base-dark">No documents yet.</p>
            ) : (
              <div className="space-y-4">
                {documents.map((doc) => {
                  const docMeta = doc.other as DocumentWorkflowMeta;
                  return (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-4 border border-base-lighter rounded-lg"
                    >
                      <div>
                        <div className="flex items-center space-x-3">
                          <svg className="w-5 h-5 text-base" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span className="text-sm font-medium text-ink">{doc.title}</span>
                          <StatusChip status={doc.status || 'draft'} />
                        </div>
                        <p className="text-sm text-base-dark mt-1 ml-8">
                          {docMeta?.document_role === 'draft' ? 'Applicant Draft' : 'Analysis Document'}
                        </p>
                        <p className="text-xs text-base mt-1 ml-8">
                          Created {new Date(doc.created_at).toLocaleString()}
                        </p>
                      </div>
                      <Link
                        href={`/step/${docMeta?.document_role === 'draft' ? 3 : 4}/${id}`}
                        className="text-sm text-primary hover:text-primary-dark"
                      >
                        View
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
