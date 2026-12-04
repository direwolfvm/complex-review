'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewCasePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateCase = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/cases', { method: 'POST' });
      const body = await response.json();

      if (!response.ok) {
        throw new Error(body?.error || 'Failed to create case');
      }

      router.push(`/step/2/${body.processInstanceId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create case');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-lg border border-base-lighter p-8">
        <h1 className="text-2xl font-bold text-ink mb-2">Start new case</h1>
        <p className="text-base-dark mb-6">
          Begin a new environmental review process. You&apos;ll be guided through a 5-step workflow:
        </p>

        <ol className="space-y-3 mb-8">
          <li className="flex items-start">
            <span className="shrink-0 w-6 h-6 bg-primary-lighter text-primary-dark rounded-full flex items-center justify-center text-sm font-medium mr-3">
              ✓
            </span>
            <div>
              <span className="font-medium text-ink">Step 1: Authentication</span>
              <span className="text-primary ml-2">(Complete)</span>
            </div>
          </li>
          <li className="flex items-start">
            <span className="shrink-0 w-6 h-6 bg-primary-lighter text-primary-dark rounded-full flex items-center justify-center text-sm font-medium mr-3">
              2
            </span>
            <div>
              <span className="font-medium text-ink">Step 2: Project Information</span>
              <p className="text-sm text-base-dark">Fill out the project details form</p>
            </div>
          </li>
          <li className="flex items-start">
            <span className="shrink-0 w-6 h-6 bg-base-lightest text-ink rounded-full flex items-center justify-center text-sm font-medium mr-3">
              3
            </span>
            <div>
              <span className="font-medium text-ink">Step 3: Applicant Document</span>
              <p className="text-sm text-base-dark">Draft your project analysis document</p>
            </div>
          </li>
          <li className="flex items-start">
            <span className="shrink-0 w-6 h-6 bg-base-lightest text-ink rounded-full flex items-center justify-center text-sm font-medium mr-3">
              4
            </span>
            <div>
              <span className="font-medium text-ink">Step 4: Analyst Review</span>
              <p className="text-sm text-base-dark">Agency analyst reviews and creates analysis</p>
            </div>
          </li>
          <li className="flex items-start">
            <span className="shrink-0 w-6 h-6 bg-base-lightest text-ink rounded-full flex items-center justify-center text-sm font-medium mr-3">
              5
            </span>
            <div>
              <span className="font-medium text-ink">Step 5: Approval</span>
              <p className="text-sm text-base-dark">Final review and approval</p>
            </div>
          </li>
        </ol>

        {error && (
          <div className="mb-4 bg-error-lighter border border-error-dark text-error-dark px-4 py-3 rounded-md text-sm">
            {error}
          </div>
        )}

        <div className="flex space-x-4">
          <button
            onClick={handleCreateCase}
            disabled={loading}
            className="flex-1 bg-primary text-white px-4 py-2 rounded-md hover:bg-primary-dark disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Start Case'}
          </button>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 border border-base-light rounded-md text-ink hover:bg-base-lightest"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
