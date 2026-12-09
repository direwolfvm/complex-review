/**
 * Signed links handed to the Document Server: where to fetch a revision, and where to
 * send save callbacks.
 *
 * They are signed with a secret the Document Server does not have. The ONLYOFFICE JWT
 * secret is shared with every app that uses the same Document Server, so signing links
 * with it would let any of those apps mint a link to our documents.
 */
import jwt from 'jsonwebtoken';

export interface LinkClaims {
  purpose: 'ds-fetch' | 'callback';
  tenant: string;
  document: number;
  seq?: number;
}

export class InvalidLinkError extends Error {}

export class LinkSigner {
  constructor(private readonly secret: string) {
    if (!secret || secret.length < 32) {
      throw new Error('ONLYOFFICE_LINK_SECRET must be set and at least 32 characters');
    }
  }

  sign(payload: Record<string, unknown>, expiresIn?: string): string {
    return jwt.sign(payload, this.secret, {
      algorithm: 'HS256',
      ...(expiresIn ? { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] } : {}),
    });
  }

  /** Verify a link token and that it was issued for this purpose and this document. */
  verify(token: string | null, purpose: LinkClaims['purpose'], documentId: number): LinkClaims {
    try {
      const claims = jwt.verify(token || '', this.secret, { algorithms: ['HS256'] }) as unknown as LinkClaims;
      if (claims.purpose !== purpose || claims.document !== documentId || typeof claims.tenant !== 'string') {
        throw new Error('scope');
      }
      return claims;
    } catch {
      throw new InvalidLinkError('invalid link');
    }
  }
}
