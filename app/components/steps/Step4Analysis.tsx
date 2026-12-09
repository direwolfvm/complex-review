'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import OnlyOfficeEditor from '@/components/editor/OnlyOfficeEditor';
import StatusChip from '@/components/ui/StatusChip';
import type { ProcessInstance, DecisionElement, CaseEvent, Document, CaseEventWorkflowMeta, DocumentWorkflowMeta } from '@/lib/types/database';

interface Step4AnalysisProps {
  processInstance: ProcessInstance;
  decisionElement: DecisionElement | null;
  currentStep: number;
  task: CaseEvent | null;
  documents: Document[];
}

export default function Step4Analysis({
  processInstance,
  decisionElement,
  currentStep,
  task,
  documents,
}: Step4AnalysisProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDraft, setShowDraft] = useState(true);

  // Check for revision request
  const taskMeta = (task?.other as CaseEventWorkflowMeta) || {};
  const isRevision = taskMeta.revision_requested;
  const revisionComments = taskMeta.revision_comments;

  const byRole = (role: 'draft' | 'analysis') =>
    documents.find((d) => (d.other as DocumentWorkflowMeta | null)?.document_role === role) || null;
  const analysisDoc = byRole('analysis');
  const draftDoc = byRole('draft');

  const handleComplete = async () => {
    setLoading(true);
    setError(null);

    try {
      // The document is already with the server; submitting saves anything still in
      // the editor and freezes that revision.
      const response = await fetch(`/api/cases/${processInstance.id}/steps/4`, { method: 'POST' });
      const body = await response.json();

      if (!response.ok) {
        throw new Error(body?.error || 'Failed to complete step');
      }

      router.push(`/case/${processInstance.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete step');
      setLoading(false);
    }
  };

  const isCurrentStep = currentStep === 4;
  const isCompleted = currentStep > 4;

  return (
    <div className="max-w-7xl mx-auto">
      {/* Revision notice */}
      {isRevision && (
        <div className="usa-alert usa-alert--warning mt-0 mb-4">
          <div className="usa-alert__body">
            <h2 className="usa-alert__heading">Revisions Requested</h2>
            {revisionComments && <p className="usa-alert__text">{revisionComments}</p>}
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg border border-base-lighter p-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center space-x-2 text-sm text-base-dark mb-2">
            <span className="uppercase tracking-wide text-xs font-bold">Agency review</span>
            {isCompleted && (
              <StatusChip status="completed" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-ink">Environmental review analysis</h1>
          <p className="text-base-dark mt-1">
            {decisionElement?.description || 'Review the applicant document and produce the environmental analysis'}
          </p>
        </div>

        {error && (
          <div role="alert" className="usa-alert usa-alert--error usa-alert--slim mb-4">
            <div className="usa-alert__body">
              <p className="usa-alert__text">{error}</p>
            </div>
          </div>
        )}

        {isCompleted ? (
          <div className="text-center py-8">
            <svg className="mx-auto h-12 w-12 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="mt-4 text-base-dark">This step has been completed.</p>
            <button type="button"
              onClick={() => router.push(`/case/${processInstance.id}`)}
              className="usa-button usa-button--unstyled mt-4"
            >
              View Case
            </button>
          </div>
        ) : (
          <>
            {/* Side by side view toggle */}
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <button type="button"
                  onClick={() => setShowDraft(!showDraft)}
                  aria-expanded={showDraft}
                  className="usa-button usa-button--outline mr-0 w-auto px-3 py-2 text-sm"
                >
                  {showDraft ? 'Hide' : 'Show'} Applicant Draft
                </button>
              </div>
            </div>

            {/* Content area - side by side when draft is shown */}
            <div className={`grid gap-4 ${showDraft ? 'md:grid-cols-2' : ''}`}>
              {/* Applicant draft (read-only) */}
              {showDraft && draftDoc && (
                <div className="border border-base-lighter rounded-lg p-4 bg-gray-2">
                  <h3 className="text-sm font-medium text-ink mb-2">Applicant draft document</h3>
                  <OnlyOfficeEditor documentId={draftDoc.id} label="Applicant draft document" height={640} />
                </div>
              )}

              {/* Analysis editor */}
              <div className={showDraft ? '' : 'col-span-full'}>
                <h3 className="text-sm font-medium text-ink mb-2">Your analysis</h3>
                {analysisDoc ? (
                  <OnlyOfficeEditor documentId={analysisDoc.id} label="Environmental analysis" height={640} />
                ) : (
                  <p className="text-base-dark">This case has no analysis document yet.</p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-6 flex justify-end space-x-4">
              <button type="button"
                onClick={() => router.push(`/case/${processInstance.id}`)}
                className="usa-button usa-button--outline"
              >
                &larr; Back to case
              </button>
              <button type="button"
                onClick={handleComplete}
                disabled={loading || !isCurrentStep || !analysisDoc}
                className="usa-button"
              >
                {loading ? 'Submitting...' : 'Submit for Approval'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
