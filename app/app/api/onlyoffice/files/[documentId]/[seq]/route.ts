import { NextResponse } from 'next/server';
import { findDocumentServices } from '@/lib/onlyoffice/service';
import { DOCX_CONTENT_TYPE, DocumentNotFoundError } from '@/lib/onlyoffice/documents';
import { InvalidLinkError } from '@/lib/onlyoffice/links';

/**
 * The Document Server fetches the file to edit from here. The link is signed by this
 * app, expires, and names one revision of one document, so it cannot be altered to
 * fetch anything else.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ documentId: string; seq: string }> }
) {
  const { documentId: rawId, seq: rawSeq } = await params;
  const documentId = Number.parseInt(rawId, 10);
  const seq = Number.parseInt(rawSeq, 10);
  const services = findDocumentServices();

  if (!services || !Number.isFinite(documentId) || !Number.isFinite(seq)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  try {
    const claims = services.links.verify(new URL(request.url).searchParams.get('t'), 'ds-fetch', documentId);
    if (claims.seq !== seq) throw new InvalidLinkError('invalid link');

    const buffer = await services.documents.revisionFile(claims.tenant, documentId, seq);
    return new Response(new Uint8Array(buffer), {
      headers: { 'Content-Type': DOCX_CONTENT_TYPE, 'Cache-Control': 'private, no-store' },
    });
  } catch (err) {
    if (err instanceof InvalidLinkError) return NextResponse.json({ error: 'Invalid link' }, { status: 403 });
    if (err instanceof DocumentNotFoundError) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    console.error('ONLYOFFICE file fetch failed:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
