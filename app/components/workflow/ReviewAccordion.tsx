'use client';

import { useState } from 'react';
import OnlyOfficeEditor from '@/components/editor/OnlyOfficeEditor';
import type { Project, Document, DocumentWorkflowMeta } from '@/lib/types/database';
import { stepName } from '@/lib/workflow/stepNames';

/**
 * Review and Submit (USWDS accordion, bordered, multiselectable): one
 * expandable section per step, in side-navigation order, each holding that
 * step's full content.
 */
function Section({
  step,
  children,
  defaultOpen = false,
}: {
  step: number;
  children: React.ReactNode | ((open: boolean) => React.ReactNode);
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = `review-step-${step}`;
  return (
    <>
      <h3 className="usa-accordion__heading">
        <button
          type="button"
          className="usa-accordion__button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        >
          {stepName(step)}
        </button>
      </h3>
      <div id={id} className="usa-accordion__content" hidden={!open}>
        {typeof children === 'function' ? children(open) : children}
      </div>
    </>
  );
}

/**
 * The editor is mounted only while its section is open: a collapsed section should not
 * hold a connection to the Document Server.
 */
function DocBody({ doc, label, open }: { doc: Document | null; label: string; open: boolean }) {
  if (!doc) return <p className="text-base-dark">Not submitted yet.</p>;
  if (!open) return null;
  return <OnlyOfficeEditor documentId={doc.id} label={label} height={560} />;
}

export default function ReviewAccordion({ project, documents }: { project: Project; documents: Document[] }) {
  const byRole = (role: 'draft' | 'analysis') =>
    documents.find((d) => (d.other as DocumentWorkflowMeta | null)?.document_role === role) || null;
  const fields: [string, string | null | undefined][] = [
    ['Title', project.title],
    ['Description', project.description],
    ['Lead agency', project.lead_agency],
    ['Sector', project.sector],
    ['Location', project.location_text],
  ];
  return (
    <section aria-labelledby="review-heading" className="mb-6">
      <h2 id="review-heading" className="mb-3 text-lg font-bold text-ink">
        Review the case
      </h2>
      <div className="usa-accordion usa-accordion--bordered usa-accordion--multiselectable">
        <Section step={2}>
          <dl className="grid gap-4 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm font-bold text-ink">{label}</dt>
                <dd className="mt-1 text-sm text-ink">{value || <span className="text-base">Not answered</span>}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section step={3}>
          {(open) => <DocBody doc={byRole('draft')} label="Applicant document" open={open} />}
        </Section>
        <Section step={4} defaultOpen>
          {(open) => <DocBody doc={byRole('analysis')} label="Environmental analysis" open={open} />}
        </Section>
      </div>
    </section>
  );
}
