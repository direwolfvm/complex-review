import { requireSession, errorResponse, ApiError } from '@/lib/api/session';
import { loadDocumentContext } from '@/lib/workflow/documents';
import { findDocumentServices } from '@/lib/onlyoffice/service';
import { DOCX_CONTENT_TYPE } from '@/lib/onlyoffice/documents';

/**
 * Download the current revision as a Word file. Any member of the tenant may read it;
 * the stored bytes are checked against their recorded hash before they are sent.
 */
export async function GET(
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
      throw new ApiError(503, 'Document storage is not configured');
    }

    const doc = await loadDocumentContext(session.db, session.tenantId, documentId);
    if (!doc) {
      throw new ApiError(404, 'Document not found');
    }

    const head = await services.documents.verifiedHead(session.tenantId, documentId);
    const filename = `${doc.title.replace(/[^\w .-]+/g, '').trim() || 'document'}-r${head.seq}.docx`;

    return new Response(new Uint8Array(head.buffer), {
      headers: {
        'Content-Type': DOCX_CONTENT_TYPE,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
