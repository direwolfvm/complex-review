'use client';

import { useCallback, useEffect, useState } from 'react';
import { DocumentEditor } from '@onlyoffice/document-editor-react';

interface LostSession {
  at: string;
  recovered_seq: number | null;
  last_save_at: string | null;
}

interface EditorSession {
  config: Record<string, unknown>;
  documentServerUrl: string;
  access: 'edit' | 'view';
  headSeq: number;
  lostSession: LostSession | null;
}

interface OnlyOfficeEditorProps {
  documentId: number;
  /** Accessible name for the editor region, for example "Applicant draft". */
  label: string;
  height?: number;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * A Word document, edited or viewed in ONLYOFFICE.
 *
 * The component asks the server for a signed configuration and renders whatever it is
 * given. Whether this person may edit is decided there, not here: a caller without
 * edit rights receives a read-only configuration and the editor opens in view mode.
 * Several people with the same document open share one live copy.
 */
export default function OnlyOfficeEditor({ documentId, label, height = 720 }: OnlyOfficeEditorProps) {
  const [session, setSession] = useState<EditorSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Remounts the editor when a new configuration replaces an outdated one.
  const [generation, setGeneration] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch(`/api/documents/${documentId}/editor`, { method: 'POST' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body?.error || 'The document could not be opened');
      }
      const next = body as EditorSession;
      // Only a recent restart is worth telling someone about.
      const recent = next.lostSession && Date.now() - Date.parse(next.lostSession.at) < DAY;
      setSession({ ...next, lostSession: recent ? next.lostSession : null });
      setGeneration((value) => value + 1);
    } catch (err) {
      setSession(null);
      setError(err instanceof Error ? err.message : 'The document could not be opened');
    }
  }, [documentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const downloadHref = `/api/documents/${documentId}/download`;

  if (error) {
    return (
      <div role="alert" className="usa-alert usa-alert--error">
        <div className="usa-alert__body">
          <h3 className="usa-alert__heading">The document editor is unavailable</h3>
          <p className="usa-alert__text">
            {error}. Your document is safe. You can{' '}
            <a className="usa-link" href={downloadHref}>
              download the current version
            </a>{' '}
            or try again.
          </p>
          <button type="button" className="usa-button usa-button--outline mt-2" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <p className="text-base-dark" role="status">
        Opening {label.toLowerCase()}&hellip;
      </p>
    );
  }

  const lost = session.lostSession;

  return (
    <div>
      {lost &&
        (lost.recovered_seq ? (
          <div className="usa-alert usa-alert--info usa-alert--slim mb-3">
            <div className="usa-alert__body">
              <p className="usa-alert__text">
                The document editor restarted at {new Date(lost.at).toLocaleTimeString()}. Unsaved edits were
                recovered; please check your most recent changes.
              </p>
            </div>
          </div>
        ) : (
          <div role="alert" className="usa-alert usa-alert--warning usa-alert--slim mb-3">
            <div className="usa-alert__body">
              <p className="usa-alert__text">
                The document editor restarted at {new Date(lost.at).toLocaleTimeString()}. Edits made after{' '}
                {lost.last_save_at ? new Date(lost.last_save_at).toLocaleTimeString() : 'the document was opened'}{' '}
                may not have been saved; please check your most recent changes.
              </p>
            </div>
          </div>
        ))}

      <section
        aria-label={label}
        className="border border-base-light rounded-lg overflow-hidden"
        style={{ height }}
      >
        <DocumentEditor
          key={generation}
          id={`onlyoffice-editor-${documentId}`}
          documentServerUrl={session.documentServerUrl}
          config={session.config}
          height="100%"
          width="100%"
          // The server ended or replaced this editing session (for example on
          // submission), so ask it for the current one instead of showing a stale copy.
          events_onRequestRefreshFile={() => void load()}
          events_onError={(event: { data?: { errorDescription?: string } }) =>
            console.warn('ONLYOFFICE editor error:', event?.data)
          }
          onLoadComponentError={() => {
            setSession(null);
            setError('The document editor did not load');
          }}
        />
      </section>

      <p className="mt-2 text-sm text-base-dark">
        {session.access === 'edit'
          ? 'Changes are saved automatically as you type. '
          : 'You are viewing this document; it cannot be edited from here. '}
        <a className="usa-link" href={downloadHref}>
          Download as Word
        </a>
      </p>
    </div>
  );
}
