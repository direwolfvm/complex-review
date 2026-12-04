/**
 * Status chip: icon + words, never color alone (PIC Design System `chip` style).
 * Done states use the success tokens so they read differently from the
 * app's forest identity color.
 */
type Tone = 'done' | 'active' | 'waiting' | 'neutral';

const TONE_FOR_STATUS: Record<string, Tone> = {
  completed: 'done',
  approved: 'done',
  underway: 'active',
  'in progress': 'active',
  pending: 'waiting',
  paused: 'waiting',
  draft: 'neutral',
};

const STYLES: Record<Tone, string> = {
  done: 'bg-success-lighter text-ink border-success',
  active: 'bg-primary-lighter text-primary-dark border-primary-light',
  waiting: 'bg-warning-lighter text-ink border-yellow-20v',
  neutral: 'bg-base-lightest text-ink border-base-lighter',
};

function ChipIcon({ tone }: { tone: Tone }) {
  const common = { 'aria-hidden': true, viewBox: '0 0 24 24', fill: 'currentColor' } as const;
  const size = 'w-3.5 h-3.5 shrink-0';
  switch (tone) {
    case 'done':
      return (
        <svg {...common} className={`${size} text-success-dark`}>
          <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />
        </svg>
      );
    case 'active':
      return (
        <svg {...common} className={size}>
          <path d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" />
        </svg>
      );
    case 'waiting':
      return (
        <svg {...common} className={size}>
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 11h-5v-2h3V6h2z" />
        </svg>
      );
    default:
      return (
        <svg {...common} className={size}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm-1 7V3.5L18.5 9z" />
        </svg>
      );
  }
}

export default function StatusChip({ status }: { status: string }) {
  const key = (status || 'draft').toLowerCase();
  const tone = TONE_FOR_STATUS[key] ?? 'neutral';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded-sm text-xs font-bold uppercase tracking-wide ${STYLES[tone]}`}
    >
      <ChipIcon tone={tone} />
      {status || 'draft'}
    </span>
  );
}
