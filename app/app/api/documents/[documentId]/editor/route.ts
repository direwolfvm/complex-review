import { NextResponse } from 'next/server';
import { requireSession, requireProcessInTenant, errorResponse, ApiError } from '@/lib/api/session';
import { loadDocumentContext } from '@/lib/workflow/documents';
import { canUserAccessStep } from '@/lib/workflow/engine';
import { findDocumentServices } from '@/lib/onlyoffice/service';
import type { ProcessInstanceWorkflowMeta } from '@/lib/types/database';

/**
 * Issue a signed editor configuration for one document.
 *
 * The server decides whether the caller edits or only views, and puts that in the
 * signed configuration; the browser cannot change it. Editing needs two things to
 * hold: the case is on the step that owns the document, and the caller may act on
 * that step. Every other member of the tenant gets a read-only view.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId: raw } = await params;
    const documentId = Number.parseInt(raw, 10);
    if (!Number.isFinite(documentId)) {
      throw new ApiError(400, 'Invalid document id');
    }

    const session = await requireSession();
    const services = findDocumentServices();
    if (!services) {
      throw new ApiError(503, 'Document editing is not configured');
    }

    const doc = await loadDocumentContext(session.db, session.tenantId, documentId);
    if (!doc) {
      throw new ApiError(404, 'Document not found');
    }

    const process = await requireProcessInTenant(session, doc.parentProcessId);
    const currentStep = (process.other as ProcessInstanceWorkflowMeta | null)?.current_step;
    const onOwningStep = currentStep === doc.step;
    const { canAccess } = onOwningStep
      ? await canUserAccessStep(session.db, session.userId, doc.step, doc.parentProcessId, session.tenantId)
      : { canAccess: false };

    const result = await services.documents.editorConfig(
      session.tenantId,
      documentId,
      { id: session.userId, name: session.displayName },
      canAccess ? 'edit' : 'view'
    );

    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
