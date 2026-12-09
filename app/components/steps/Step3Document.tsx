'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import OnlyOfficeEditor from '@/components/editor/OnlyOfficeEditor';
import StatusChip from '@/components/ui/StatusChip';
import type { ProcessInstance, DecisionElement, Document, DocumentWorkflowMeta } from '@/lib/types/database';

interface Step3DocumentProps {
  processInstance: ProcessInstance;
  decisionElement: DecisionElement | null;
  currentStep: number;
  documents: Document[];
}

export default function Step3Document({
  processInstance,
  decisionElement,
  currentStep,
  documents,
}: Step3DocumentProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draft =
    documents.find((d) => (d.other as DocumentWorkflowMeta | null)?.document_role === 'draft') || null;

  const handleComplete = async () => {
    setLoading(true);
    setError(null);

    try {
      // The document is already with the server; submitting saves anything still in
      // the editor and freezes that revision.
      const response = await fetch(`/api/cases/${processInstance.id}/steps/3`, { method: 'POST' });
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

  const isCurrentStep = currentStep === 3;
  const isCompleted = currentStep > 3;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-white rounded-lg border border-base-lighter p-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center space-x-2 text-sm text-base-dark mb-2">
            <span className="uppercase tracking-wide text-xs font-bold">Applicant</span>
            {isCompleted && (
              <StatusChip status="completed" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-ink">Applicant document</h1>
          <p className="text-base-dark mt-1">
            {decisionElement?.description || 'Draft your project analysis document'}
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
            {/* Editor */}
            <div className="mb-6">
              {draft ? (
                <OnlyOfficeEditor documentId={draft.id} label="Applicant document" />
              ) : (
                <p className="text-base-dark">This case has no applicant document yet.</p>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-4">
              <button type="button"
                onClick={() => router.push(`/case/${processInstance.id}`)}
                className="usa-button usa-button--outline"
              >
                &larr; Back to case
              </button>
              <button type="button"
                onClick={handleComplete}
                disabled={loading || !isCurrentStep || !draft}
                className="usa-button"
              >
                {loading ? 'Submitting...' : 'Submit and Continue'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
