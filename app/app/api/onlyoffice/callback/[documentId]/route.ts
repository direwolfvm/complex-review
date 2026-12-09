import { NextResponse } from 'next/server';
import { findDocumentServices } from '@/lib/onlyoffice/service';
import { CallbackAuthError } from '@/lib/onlyoffice/client';
import { CallbackRejectedError, DocumentNotFoundError } from '@/lib/onlyoffice/documents';
import { InvalidLinkError } from '@/lib/onlyoffice/links';

/**
 * Save callback from the Document Server. There is no user session here; the request
 * is authenticated twice instead:
 *
 *  - the link token in the URL, signed with a secret only this app holds and bound to
 *    this document, proves we issued this callback address; and
 *  - the Document Server's own JWT proves the body came from it.
 *
 * The reply matters. {error: 0} tells the Document Server the save is safe and it may
 * discard its copy, so it is sent only once the revision is stored. Anything else
 * makes the server keep the file.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> }
) {
  const { documentId: raw } = await params;
  const documentId = Number.parseInt(raw, 10);
  const services = findDocumentServices();

  if (!services || !Number.isFinite(documentId)) {
    return NextResponse.json({ error: 1 }, { status: 404 });
  }

  try {
    const claims = services.links.verify(new URL(request.url).searchParams.get('t'), 'callback', documentId);
    const body = await request.json().catch(() => null);
    const payload = services.oo.verifyCallback(request.headers.get('authorization'), body);

    return NextResponse.json(await services.documents.handleCallback(claims.tenant, documentId, payload));
  } catch (err) {
    if (err instanceof InvalidLinkError) return NextResponse.json({ error: 1 }, { status: 403 });
    if (err instanceof CallbackAuthError) return NextResponse.json({ error: 1 }, { status: 401 });
    if (err instanceof CallbackRejectedError) return NextResponse.json({ error: 1 }, { status: 400 });
    if (err instanceof DocumentNotFoundError) return NextResponse.json({ error: 1 }, { status: 404 });
    console.error('ONLYOFFICE callback failed:', err);
    return NextResponse.json({ error: 1 }, { status: 500 });
  }
}
