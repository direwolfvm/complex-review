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
