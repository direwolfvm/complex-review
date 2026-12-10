/**
 * Talking to ONLYOFFICE Docs: signing editor configurations, verifying save callbacks,
 * the Command Service, and safe download of files the Document Server hands back.
 *
 * Ported from the cloud.gov demonstration in the shared ONLYOFFICE deployment
 * (demo/backend/onlyoffice.js), which was exercised against the deployed server.
 */
import jwt from 'jsonwebtoken';

export interface OnlyOfficeOptions {
  /** Document Server URL browsers use. */
  publicUrl: string;
  /** Document Server URL this server uses; defaults to publicUrl. */
  internalUrl?: string;
  /** Shared secret, the same value configured in the Document Server. */
  jwtSecret: string;
  fetchImpl?: typeof fetch;
}

export interface CommandResult {
  error: number;
  url?: string;
  key?: string;
  [extra: string]: unknown;
}

export interface CallbackPayload {
  key: string;
  status: number;
  url?: string;
  changesurl?: string;
  users?: string[];
  actions?: Array<{ type: number; userid: string }>;
  lastsave?: string;
  forcesavetype?: number;
}

export class CallbackAuthError extends Error {}

export class OnlyOffice {
  readonly publicUrl: string;
  private readonly internalUrl: string;
  private readonly secret: string;
  private readonly fetchImpl: typeof fetch;
  private readonly allowedHosts: Set<string>;

  constructor({ publicUrl, internalUrl, jwtSecret, fetchImpl = fetch }: OnlyOfficeOptions) {
    if (!jwtSecret || jwtSecret.length < 32) {
      throw new Error('The ONLYOFFICE JWT secret must be set and at least 32 characters');
    }
    this.publicUrl = publicUrl.replace(/\/$/, '');
    this.internalUrl = (internalUrl || publicUrl).replace(/\/$/, '');
    this.secret = jwtSecret;
    this.fetchImpl = fetchImpl;
    this.allowedHosts = new Set([new URL(this.publicUrl).host, new URL(this.internalUrl).host]);
  }

  /** Sign an editor configuration. The expiry limits replay of a config after access changes. */
  signConfig(config: object, expiresIn: jwt.SignOptions['expiresIn'] = '15m'): string {
    return jwt.sign(config, this.secret, { algorithm: 'HS256', expiresIn });
  }

  /**
   * Verify an incoming callback. ONLYOFFICE sends the JWT in the Authorization header
   * (as `{payload: body}`) and/or in `body.token`. The verified token is the only
   * source of truth; the unsigned JSON body is ignored.
   */
  verifyCallback(authorization: string | null, body: unknown): CallbackPayload {
    let token: string | null = null;
    if (authorization?.startsWith('Bearer ')) token = authorization.slice(7);
    if (!token && body && typeof body === 'object' && typeof (body as { token?: unknown }).token === 'string') {
      token = (body as { token: string }).token;
    }
    if (!token) throw new CallbackAuthError('missing callback token');

    let decoded: jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'], clockTolerance: 60 }) as jwt.JwtPayload;
    } catch {
      throw new CallbackAuthError('invalid callback token');
    }

    const inner = decoded.payload;
    const payload = inner && typeof inner === 'object' && inner.key ? inner : decoded;
    if (typeof payload.key !== 'string' || typeof payload.status !== 'number') {
      throw new CallbackAuthError('callback token has no document key');
    }
    return payload as CallbackPayload;
  }

  /**
   * Download a file the Document Server told us about. Only URLs on the Document
   * Server's own host are fetched, with no redirects, so a forged callback cannot make
   * this server request arbitrary addresses.
   */
  async download(url: string, { maxBytes = 300 * 1024 * 1024 } = {}): Promise<Buffer> {
    const target = new URL(url);
    if (!this.allowedHosts.has(target.host)) {
      throw new Error(`refusing to download from unexpected host ${target.host}`);
    }
    const internal = new URL(this.internalUrl);
    target.protocol = internal.protocol;
    target.host = internal.host;

    const response = await this.fetchImpl(target, { redirect: 'error', signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`download failed: HTTP ${response.status}`);
    if (Number(response.headers.get('content-length') || 0) > maxBytes) throw new Error('download too large');

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxBytes) throw new Error('download too large');
    return buffer;
  }

  /** Command Service: forcesave, info, drop, getForgotten, deleteForgotten. */
  async command(body: Record<string, unknown>): Promise<CommandResult> {
    const token = jwt.sign(body, this.secret, { algorithm: 'HS256', expiresIn: '5m' });
    const response = await this.fetchImpl(`${this.internalUrl}/command`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...body, token }),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    try {
      return JSON.parse(text) as CommandResult;
    } catch {
      return { error: -1, raw: text.slice(0, 200), httpStatus: response.status };
    }
  }

  async healthy(): Promise<boolean> {
    try {
      const response = await this.fetchImpl(`${this.internalUrl}/healthcheck`, {
        signal: AbortSignal.timeout(5000),
      });
      return response.ok && (await response.text()).trim() === 'true';
    } catch {
      return false;
    }
  }
}
