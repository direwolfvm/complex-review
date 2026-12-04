/** Plain-language names for the workflow steps, shared by navigation and buttons. */
export const STEP_NAMES: Record<number, string> = {
  1: 'Case created',
  2: 'Project information',
  3: 'Applicant document',
  4: 'Environmental analysis',
  5: 'Approval',
};

export function stepName(step: number): string {
  return STEP_NAMES[step] ?? `Step ${step}`;
}

/** Side-navigation groups, in workflow order. */
export const STEP_GROUPS: { name: string; steps: number[] }[] = [
  { name: 'Applicant', steps: [2, 3] },
  { name: 'Agency review', steps: [4, 5] },
];

/** Who holds the case at each step, for hand-off visibility. */
export const STEP_OWNER: Record<number, string> = {
  1: 'Applicant',
  2: 'Applicant',
  3: 'Applicant',
  4: 'Analyst',
  5: 'Approver',
};

export function stepGroup(step: number): string {
  return STEP_GROUPS.find((g) => g.steps.includes(step))?.name ?? '';
}

/** Plain-language hand-off line for the case status card and dashboard. */
export function handoffText(currentStep: number, status?: string | null): { holder: string; next: string } {
  if (currentStep > 5 || status === 'completed' || status === 'approved') {
    return { holder: 'Nobody', next: 'The case is approved and closed. No action is needed.' };
  }
  const holder = STEP_OWNER[currentStep] ?? 'Applicant';
  const next: Record<number, string> = {
    1: 'The applicant starts the case.',
    2: 'The applicant completes the project information.',
    3: 'The applicant writes and submits the applicant document.',
    4: 'An analyst reviews the applicant document and writes the environmental analysis.',
    5: 'An approver reviews the analysis, then approves it or asks for changes.',
  };
  return { holder, next: next[currentStep] ?? '' };
}

/** "Step 3 of 5: Applicant document", or "Complete" once the case is past approval. */
export function stepLabel(step: number): string {
  if (step > 5) return 'Complete';
  return `Step ${step} of 5: ${stepName(step)}`;
}

/**
 * Format a case date. Date-only values (YYYY-MM-DD, e.g. start_date) are
 * read as local dates so they don't shift a day west of UTC.
 */
export function formatCaseDate(value: string | null | undefined): string {
  if (!value) return '-';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Date(dateOnly ? `${value}T00:00:00` : value).toLocaleDateString();
}
