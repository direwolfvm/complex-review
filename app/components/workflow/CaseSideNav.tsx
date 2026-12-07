import Link from 'next/link';
import { STEP_GROUPS, stepName } from '@/lib/workflow/stepNames';

interface CaseSideNavProps {
  processId: number | string;
  caseTitle: string;
  currentStep: number;
  /** The step on screen, or 'overview' for the case page. */
  active: number | 'overview';
  completed?: boolean;
}

function DoneTick() {
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success" aria-hidden="true">
      <svg className="h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />
      </svg>
    </span>
  );
}

function Marker({ state, num }: { state: 'done' | 'current' | 'upcoming'; num: number }) {
  if (state === 'done') return <DoneTick />;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
        state === 'current' ? 'bg-primary text-white' : 'border border-base-dark text-base-dark'
      }`}
    >
      {num}
    </span>
  );
}

/**
 * Case side navigation (USWDS side navigation): every step is reachable
 * at any time; state is shown with a marker and words, not color alone.
 */
export default function CaseSideNav({ processId, caseTitle, currentStep, active, completed }: CaseSideNavProps) {
  const allDone = completed || currentStep > 5;
  const stateOf = (step: number): 'done' | 'current' | 'upcoming' =>
    allDone || step < currentStep ? 'done' : step === currentStep ? 'current' : 'upcoming';
  const stateWords = { done: 'completed', current: 'current step', upcoming: 'not started' };

  return (
    <nav aria-label="Case steps" className="overflow-hidden rounded-md bg-white shadow-card">
      <div className="bg-primary-dark px-4 py-3 text-white">
        <p className="text-[10px] uppercase tracking-wider">Case</p>
        <p className="font-bold leading-snug">{caseTitle}</p>
      </div>
      <ul className="usa-sidenav">
        <li className="usa-sidenav__item">
          <Link
            href={`/case/${processId}`}
            aria-current={active === 'overview' ? 'page' : undefined}
            className={active === 'overview' ? 'usa-current' : undefined}
          >
            Case overview
          </Link>
        </li>
        {STEP_GROUPS.map((group) => {
          const groupCurrent = !allDone && group.steps.includes(currentStep);
          return (
            <li key={group.name} className="usa-sidenav__item">
              <p
                className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wide ${
                  groupCurrent ? 'bg-primary text-white' : 'bg-base-lightest text-ink'
                }`}
              >
                {group.name}
              </p>
              <ul className="usa-sidenav__sublist">
                {group.steps.map((step) => {
                  const state = stateOf(step);
                  const isActive = active === step;
                  return (
                    <li key={step} className="usa-sidenav__item">
                      <Link
                        href={`/step/${step}/${processId}`}
                        aria-current={isActive ? 'step' : undefined}
                        className={`flex items-center gap-3 pl-4 ${isActive ? 'usa-current' : ''}`}
                      >
                        <Marker state={state} num={step} />
                        <span>
                          {stepName(step)}
                          <span className="sr-only">, {stateWords[state]}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
