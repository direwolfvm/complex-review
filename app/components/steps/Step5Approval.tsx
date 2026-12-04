'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import StatusChip from '@/components/ui/StatusChip';
import type { ProcessInstance, DecisionElement, Document, Project } from '@/lib/types/database';
import ReviewAccordion from '@/components/workflow/ReviewAccordion';

interface Step5ApprovalProps {
  processInstance: ProcessInstance;
  project: Project;
  decisionElement: DecisionElement | null;
  currentStep: number;
  documents: Document[];
}

export default function Step5Approval({
  processInstance,
  project,
  decisionElement,
  currentStep,
  documents,
}: Step5ApprovalProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState('');

  const submitDecision = async (decision: 'approved' | 'changes_requested') => {
    if (decision === 'changes_requested' && !comments.trim()) {
      setError('Say what changes are needed in Comments.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/cases/${processInstance.id}/approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, comments }),
      });
      const body = await response.json();

      if (!response.ok) {
        throw new Error(body?.error || 'Failed to record decision');
      }

      router.push(`/case/${processInstance.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record decision');
      setLoading(false);
    }
  };

  const handleApprove = () => submitDecision('approved');
  const handleRequestChanges = () => submitDecision('changes_requested');


  const isCurrentStep = currentStep === 5;
  const isCompleted = currentStep > 5 || processInstance.status === 'completed';

  return (
    <div className="max-w-4xl">
      <div className="bg-white rounded-lg border border-base-lighter p-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center space-x-2 text-sm text-base-dark mb-2">
            <span className="uppercase tracking-wide text-xs font-bold">Agency review</span>
            {isCompleted && (
              <StatusChip status="completed" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-ink">Approval</h1>
          <p className="text-base-dark mt-1">
            {decisionElement?.description || 'Review the environmental analysis and make an approval decision'}
          </p>
        </div>

        {error && (
          <div role="alert" className="mb-4 bg-error-lighter border-l-[6px] border-error-dark text-ink px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {isCompleted ? (
          <div className="text-center py-8">
            <svg className="mx-auto h-12 w-12 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="mt-4 text-lg font-medium text-ink">Case approved</p>
            <p className="mt-2 text-base-dark">This case has been approved and is now complete.</p>
            <button
              onClick={() => router.push(`/case/${processInstance.id}`)}
              className="mt-4 text-primary hover:text-primary-dark"
            >
              View case
            </button>
          </div>
        ) : (
          <>
            <ReviewAccordion project={project} documents={documents} />

            {/* Comments */}
            <div className="mb-6">
              <label htmlFor="approval-comments" className="block font-bold text-ink mb-1">
                Comments
              </label>
              <p id="approval-comments-hint" className="text-sm text-base-dark mb-2">
                Optional when you approve. Required when you ask for changes: say what the analyst needs to fix.
              </p>
              <textarea
                id="approval-comments"
                aria-describedby="approval-comments-hint"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                rows={4}
                disabled={!isCurrentStep}
                className="w-full px-3 py-2 border border-base-dark rounded-none disabled:bg-base-lightest"
                placeholder="Add any comments or feedback..."
              />
            </div>

            {/* Actions */}
            <div className="flex justify-between items-center">
              <button
                onClick={() => router.push(`/case/${processInstance.id}`)}
                className="px-4 py-2 border-2 border-ink bg-white text-ink font-bold rounded-md hover:bg-base-lightest"
              >
                &larr; Back to case
              </button>

              <div className="flex space-x-4">
                <button
                  onClick={handleRequestChanges}
                  disabled={loading || !isCurrentStep}
                  className="px-4 py-2 border-2 border-ink text-ink font-bold rounded-md bg-white hover:bg-base-lightest disabled:opacity-50"
                >
                  {loading ? 'Processing...' : 'Request changes'}
                </button>
                <button
                  onClick={handleApprove}
                  disabled={loading || !isCurrentStep}
                  className="px-6 py-2 bg-success-dark text-white font-bold rounded-md hover:bg-primary-dark disabled:bg-base-light disabled:text-ink"
                >
                  {loading ? 'Processing...' : 'Approve'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
