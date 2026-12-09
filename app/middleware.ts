import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

/**
 * The ONLYOFFICE editor runs in a frame served by the Document Server, so that origin
 * is the one frame source allowed besides our own. It is read at request time: the
 * Document Server URL is deployment configuration, not something to bake into a build.
 */
function frameSources(): string {
  const documentServer = process.env.ONLYOFFICE_PUBLIC_URL;
  if (!documentServer) return "'self'";
  try {
    return `'self' ${new URL(documentServer).origin}`;
  } catch {
    return "'self'";
  }
}

export async function middleware(request: NextRequest) {
  const response = await updateSession(request);
  response.headers.set('Content-Security-Policy', `frame-src ${frameSources()}`);
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     * - api/health (platform health check; no session to refresh)
     * - api/onlyoffice (called by the Document Server, which has no session; these
     *   routes authenticate with signed links and the Document Server's JWT instead)
     */
    '/((?!api/health|api/onlyoffice|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)',
  ],
};
