import { describe, expect, it } from 'vitest';
import { formatCaseDate, handoffText, stepLabel } from './stepNames';

describe('stepLabel', () => {
  it('names the step with its number out of five', () => {
    expect(stepLabel(3)).toBe('Step 3 of 5: Applicant document');
  });

  it('reads Complete past the approval step', () => {
    expect(stepLabel(6)).toBe('Complete');
  });
});

describe('formatCaseDate', () => {
  it('keeps a date-only value on the same calendar day', () => {
    expect(formatCaseDate('2026-02-03')).toBe(new Date(2026, 1, 3).toLocaleDateString());
  });

  it('shows a dash when there is no date', () => {
    expect(formatCaseDate(null)).toBe('-');
  });
});

describe('handoffText', () => {
  it('names who holds the case at the analysis step', () => {
    expect(handoffText(4).holder).toBe('Analyst');
  });

  it('says nobody holds a completed case', () => {
    expect(handoffText(6, 'completed').holder).toBe('Nobody');
  });
});
