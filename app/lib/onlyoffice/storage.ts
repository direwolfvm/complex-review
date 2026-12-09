/**
 * Object storage for document revisions.
 *
 * Review Works owns the authoritative .docx bytes; ONLYOFFICE only ever holds a working
 * copy. Two adapters:
 *   - S3, from the cloud.gov `s3` service bound to the app
 *   - local disk, for development and tests only (ephemeral on cloud.gov)
 *
 * Revisions are written create-only (S3 `If-None-Match: *`), so a stored revision can
 * never be overwritten, even by a bug in this app.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';

export class AlreadyExistsError extends Error {}
export class NotFoundError extends Error {}

export interface PutOptions {
  createOnly?: boolean;
  contentType?: string;
}

export interface DocumentStorage {
  readonly kind: string;
  put(key: string, body: Buffer | string, options?: PutOptions): Promise<void>;
  get(key: string): Promise<Buffer>;
  list(prefix: string): Promise<string[]>;
}

export class FsStorage implements DocumentStorage {
  readonly kind = 'fs';

  constructor(private readonly root: string) {}

  private resolve(key: string): string {
    const root = path.resolve(this.root);
    const resolved = path.resolve(root, key);
    if (!resolved.startsWith(root + path.sep)) throw new Error('bad storage key');
    return resolved;
  }

  async put(key: string, body: Buffer | string, { createOnly = false }: PutOptions = {}) {
    const target = this.resolve(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    try {
      await fs.writeFile(target, body, { flag: createOnly ? 'wx' : 'w' });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') throw new AlreadyExistsError(key);
      throw err;
    }
  }

  async get(key: string) {
    try {
      return await fs.readFile(this.resolve(key));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') throw new NotFoundError(key);
      throw err;
    }
  }

  async list(prefix: string) {
    const dir = this.resolve(prefix.replace(/\/?$/, '/x')).slice(0, -2);
    let names: string[];
    try {
      names = await fs.readdir(dir);
    } catch {
      return [];
    }
    return names.map((name) => `${prefix.replace(/\/?$/, '/')}${name}`).sort();
  }
}

interface S3Settings {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint?: string;
  prefix: string;
}

export class S3Storage implements DocumentStorage {
  readonly kind = 's3';
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly prefix: string;

  constructor({ bucket, region, accessKeyId, secretAccessKey, endpoint, prefix }: S3Settings) {
    this.bucket = bucket;
    this.prefix = prefix.replace(/\/?$/, '/');
    this.client = new S3Client({
      region,
      credentials: { accessKeyId, secretAccessKey },
      ...(endpoint ? { endpoint: endpoint.startsWith('http') ? endpoint : `https://${endpoint}` } : {}),
    });
  }

  async put(key: string, body: Buffer | string, { createOnly = false, contentType }: PutOptions = {}) {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.prefix + key,
          Body: body,
          ContentType: contentType,
          ...(createOnly ? { IfNoneMatch: '*' } : {}),
        })
      );
    } catch (err) {
      const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (createOnly && (e.$metadata?.httpStatusCode === 412 || e.name === 'PreconditionFailed')) {
        throw new AlreadyExistsError(key);
      }
      throw err;
    }
  }

  async get(key: string) {
    try {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: this.prefix + key })
      );
      if (!result.Body) throw new NotFoundError(key);
      return Buffer.from(await result.Body.transformToByteArray());
    } catch (err) {
      const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) throw new NotFoundError(key);
      throw err;
    }
  }

  async list(prefix: string) {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const result = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: this.prefix + prefix,
          ContinuationToken: token,
        })
      );
      for (const object of result.Contents || []) {
        if (object.Key) keys.push(object.Key.slice(this.prefix.length));
      }
      token = result.IsTruncated ? result.NextContinuationToken : undefined;
    } while (token);
    return keys.sort();
  }
}

interface VcapS3Instance {
  name: string;
  credentials: {
    bucket: string;
    region: string;
    access_key_id: string;
    secret_access_key: string;
    endpoint?: string;
    fips_endpoint?: string;
  };
}

/**
 * Storage from the bound cloud.gov `s3` service, or local disk when none is bound.
 *
 * Local disk in production would lose every document on the next restart, so it is
 * refused there rather than silently used.
 */
export function storageFromEnv(env: NodeJS.ProcessEnv = process.env): DocumentStorage {
  const vcap = JSON.parse(env.VCAP_SERVICES || '{}') as { s3?: VcapS3Instance[] };
  const instance = (vcap.s3 || []).find(
    (candidate) => !env.DOCS_S3_SERVICE || candidate.name === env.DOCS_S3_SERVICE
  );

  if (instance) {
    const c = instance.credentials;
    return new S3Storage({
      bucket: c.bucket,
      region: c.region,
      accessKeyId: c.access_key_id,
      secretAccessKey: c.secret_access_key,
      endpoint: c.fips_endpoint || c.endpoint,
      prefix: env.DOCS_S3_PREFIX || 'reviewworks-docs',
    });
  }

  if (env.VCAP_APPLICATION) {
    throw new Error(
      'No s3 service is bound. Documents would be written to the container disk and lost on restart.'
    );
  }

  return new FsStorage(env.DOCS_LOCAL_DIR || path.resolve('.data/documents'));
}
