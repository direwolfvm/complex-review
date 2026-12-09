import { describe, it, expect, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { OnlyOffice, CallbackAuthError, type CallbackPayload } from './client';
import {
  DocumentService,
  DocumentBusyError,
  CallbackRejectedError,
  IntegrityError,
  type DocumentRecord,
  type DocumentRecordStore,
} from './documents';
import { LinkSigner, InvalidLinkError } from './links';
import { AlreadyExistsError, NotFoundError, type DocumentStorage, type PutOptions } from './storage';

const DS = 'https://ds.example.test';
const APP = 'https://app.example.test';
const DS_SECRET = 'ds-secret-for-tests-only-0123456789abcdef';
const LINK_SECRET = 'link-secret-for-tests-only-0123456789abc';
const TENANT = 'f73ba828-b1d3-4357-986e-0094877a0188';
const DOC = 14;

const docx = (text: string) => Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.from(text)]);

class MemoryStorage implements DocumentStorage {
  readonly kind = 'memory';
  files = new Map<string, Buffer>();
  failNext = 0;

  async put(key: string, body: Buffer | string, { createOnly = false }: PutOptions = {}) {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error('injected storage failure');
    }
    if (createOnly && this.files.has(key)) throw new AlreadyExistsError(key);
    this.files.set(key, Buffer.from(body));
  }
  async get(key: string) {
    const file = this.files.get(key);
    if (!file) throw new NotFoundError(key);
    return file;
  }
  async list(prefix: string) {
    return [...this.files.keys()].filter((key) => key.startsWith(prefix)).sort();
  }
}

class MemoryRecords implements DocumentRecordStore {
  rows = new Map<number, DocumentRecord>();
  async load(tenantId: string, documentId: number) {
    const row = this.rows.get(documentId);
    return row && row.tenantId === tenantId ? structuredClone(row) : null;
  }
  async save(record: DocumentRecord) {
    this.rows.set(record.id, structuredClone(record));
  }
}

/** A Document Server that answers commands from scripted state and serves saved files. */
class FakeDocumentServer {
  files = new Map<string, Buffer>();
  sessions = new Set<string>();
  forgotten = new Map<string, string>();
  commands: Array<Record<string, unknown>> = [];
  requested: string[] = [];
  forcesave: (key: string) => number = () => 4;
  users: string[] = [];
  onInfo: (key: string) => Promise<unknown> = async () => undefined;

  fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    this.requested.push(url.toString());
    if (url.pathname === '/command') {
      const body = JSON.parse(String(init?.body));
      jwt.verify(body.token, DS_SECRET); // every command must be signed
      this.commands.push(body);
      if (body.c === 'info') {
        if (!this.sessions.has(body.key)) return Response.json({ key: body.key, error: 1 });
        // Like the real server: it reports the session's status to the callback URL
        // and waits for the reply before it answers the command.
        await this.onInfo(body.key);
        return Response.json({ key: body.key, error: 0 });
      }
      if (body.c === 'forcesave') return Response.json({ key: body.key, error: this.forcesave(body.key) });
      if (body.c === 'getForgotten') {
        const file = this.forgotten.get(body.key);
        return Response.json(file ? { key: body.key, error: 0, url: file } : { key: body.key, error: 1 });
      }
      return Response.json({ key: body.key, error: 0 });
    }
    const file = this.files.get(url.toString());
    return file ? new Response(new Uint8Array(file)) : new Response('nope', { status: 404 });
  };

  serve(name: string, content: Buffer) {
    const url = `${DS}/cache/${name}`;
    this.files.set(url, content);
    return url;
  }
}

let storage: MemoryStorage;
let records: MemoryRecords;
let ds: FakeDocumentServer;
let oo: OnlyOffice;
let links: LinkSigner;
let service: DocumentService;

const silent = { info() {}, warn() {}, error() {} };
const alice = { id: 'user-alice', name: 'Alice Applicant' };
const bob = { id: 'user-bob', name: 'Bob Analyst' };

function makeService() {
  return new DocumentService({
    storage,
    records,
    oo,
    links,
    appPublicUrl: APP,
    seeder: async (record) => ({ buffer: docx(`seed:${record.other.markdown_content ?? 'blank'}`), kind: 'markdown-conversion' }),
    log: silent,
  });
}

beforeEach(() => {
  storage = new MemoryStorage();
  records = new MemoryRecords();
  ds = new FakeDocumentServer();
  ds.onInfo = (forKey) => service.handleCallback(TENANT, DOC, { key: forKey, status: 1, users: ds.users });
  oo = new OnlyOffice({ publicUrl: DS, jwtSecret: DS_SECRET, fetchImpl: ds.fetch });
  links = new LinkSigner(LINK_SECRET);
  records.rows.set(DOC, {
    id: DOC,
    tenantId: TENANT,
    title: 'Applicant Draft Document',
    other: { document_role: 'draft', markdown_content: '# Draft', hedgedoc_note_id: 'old-note' },
  });
  service = makeService();
});

const meta = () => records.rows.get(DOC)!.other.onlyoffice!;
const key = () => meta().session.key;

async function open(user = alice, access: 'edit' | 'view' = 'edit') {
  const result = await service.editorConfig(TENANT, DOC, user, access);
  const currentKey = key();
  ds.sessions.add(currentKey);
  ds.users = [...new Set([...ds.users, user.id])];
  await service.handleCallback(TENANT, DOC, {
    key: currentKey,
    status: 1,
    users: [user.id],
    actions: [{ type: 1, userid: user.id }],
  });
  return result;
}

function saved(status: 2 | 6, name: string, content: string, lastsave: string, forKey = key()): CallbackPayload {
  return { key: forKey, status, url: ds.serve(name, docx(content)), users: [alice.id], lastsave };
}

describe('first revision', () => {
  it('converts the Markdown on the row into revision 1 and drops the Markdown', async () => {
    await service.seed(TENANT, DOC);

    const row = records.rows.get(DOC)!;
    expect(row.other.markdown_content).toBeUndefined();
    expect(row.other.hedgedoc_note_id).toBeUndefined();
    expect(row.other.document_role).toBe('draft');
    expect(meta().head_seq).toBe(1);
    expect((await storage.get('documents/14/revs/1.docx')).toString()).toContain('seed:# Draft');
  });

  it('is idempotent', async () => {
    await service.seed(TENANT, DOC);
    await service.seed(TENANT, DOC);
    expect(meta().last_seq).toBe(1);
  });

  it('refuses a document from another tenant', async () => {
    await expect(service.seed('another-tenant', DOC)).rejects.toThrow('Document not found');
  });
});

describe('editor configuration', () => {
  it('gives everyone in a session the same key, with permissions decided by the server', async () => {
    const first = await open(alice, 'edit');
    const second = await service.editorConfig(TENANT, DOC, bob, 'view');

    const a = first.config as { document: { key: string; permissions: { edit: boolean } }; editorConfig: { mode: string }; token: string };
    const b = second.config as typeof a;
    expect(a.document.key).toBe(b.document.key);
    expect(a.document.permissions.edit).toBe(true);
    expect(b.document.permissions.edit).toBe(false);
    expect(b.editorConfig.mode).toBe('view');

    // The token the Document Server trusts carries the same permissions.
    const signed = jwt.verify(b.token, DS_SECRET) as typeof b;
    expect(signed.document.permissions.edit).toBe(false);
  });

  it('points the Document Server at a link scoped to one revision of one document', async () => {
    const { config } = await service.editorConfig(TENANT, DOC, alice, 'edit');
    const url = new URL((config as { document: { url: string } }).document.url);

    expect(url.origin).toBe(APP);
    expect(url.pathname).toBe('/api/onlyoffice/files/14/1');
    const token = url.searchParams.get('t');
    expect(links.verify(token, 'ds-fetch', DOC)).toMatchObject({ tenant: TENANT, seq: 1 });
    expect(() => links.verify(token, 'ds-fetch', 15)).toThrow(InvalidLinkError);
    expect(() => links.verify(token, 'callback', DOC)).toThrow(InvalidLinkError);
  });
});

describe('save callbacks', () => {
  it('accepts only callbacks signed by the Document Server', () => {
    const payload = { key: 'rw-14-1-abcdef12', status: 1 };
    const good = jwt.sign({ payload }, DS_SECRET);
    const forged = jwt.sign({ payload }, 'some-other-secret-0123456789abcdef0123');

    expect(oo.verifyCallback(`Bearer ${good}`, {})).toMatchObject(payload);
    expect(() => oo.verifyCallback(`Bearer ${forged}`, {})).toThrow(CallbackAuthError);
    expect(() => oo.verifyCallback(null, payload)).toThrow(CallbackAuthError);
  });

  it("rejects a callback for another document's key", async () => {
    await service.seed(TENANT, DOC);
    await expect(
      service.handleCallback(TENANT, DOC, { key: 'rw-15-1-abcdef12', status: 6, url: `${DS}/x` })
    ).rejects.toThrow(CallbackRejectedError);
  });

  it('keeps the key on a force-save, ignores duplicates, and rotates on the final save', async () => {
    await open();
    const sessionKey = key();

    const forced = saved(6, 'a.docx', 'v2', '2026-12-08T10:00:00.000Z');
    expect(await service.handleCallback(TENANT, DOC, forced)).toEqual({ error: 0 });
    expect(meta().head_seq).toBe(2);
    expect(key()).toBe(sessionKey);

    // The Document Server retries: same key, same bytes, same time.
    expect(await service.handleCallback(TENANT, DOC, forced)).toEqual({ error: 0 });
    expect(meta().last_seq).toBe(2);

    const final = saved(2, 'b.docx', 'v3', '2026-12-08T10:05:00.000Z');
    expect(await service.handleCallback(TENANT, DOC, final)).toEqual({ error: 0 });
    expect(meta().head_seq).toBe(3);
    expect(key()).not.toBe(sessionKey);
    expect(meta().session.state).toBe('idle');
  });

  it('never moves the head backwards for an out-of-order save', async () => {
    await open();
    await service.handleCallback(TENANT, DOC, saved(6, 'new.docx', 'newer', '2026-12-08T10:10:00.000Z'));
    await service.handleCallback(TENANT, DOC, saved(6, 'old.docx', 'older', '2026-12-08T10:01:00.000Z'));

    expect(meta().head_seq).toBe(2);
    const revisions = await service.listRevisions(DOC);
    expect(revisions.map((r) => r.head)).toEqual([true, true, false]);
    expect(revisions[2].note).toBe('not head: stale');
  });

  it('answers error 1 when storage fails, so the save is retried, and the retry lands once', async () => {
    await open();
    const payload = saved(6, 'c.docx', 'v2', '2026-12-08T10:00:00.000Z');

    storage.failNext = 1;
    expect(await service.handleCallback(TENANT, DOC, payload)).toEqual({ error: 1 });
    expect(meta().head_seq).toBe(1);

    expect(await service.handleCallback(TENANT, DOC, payload)).toEqual({ error: 0 });
    expect(meta().head_seq).toBe(2);
    expect((await service.listRevisions(DOC)).length).toBe(2);
  });

  it('answers error 1 when the pointer cannot be stored, and finishes on the retry', async () => {
    await open();
    const payload = saved(6, 'd.docx', 'v2', '2026-12-08T10:00:00.000Z');

    const save = records.save.bind(records);
    let fail = true;
    records.save = async (record) => {
      if (fail) {
        fail = false;
        throw new Error('database unavailable');
      }
      return save(record);
    };

    expect(await service.handleCallback(TENANT, DOC, payload)).toEqual({ error: 1 });
    expect(await service.handleCallback(TENANT, DOC, payload)).toEqual({ error: 0 });
    expect(meta().head_seq).toBe(2);
    expect((await service.listRevisions(DOC)).length).toBe(2);
  });

  it('will not fetch a saved file from any host but the Document Server', async () => {
    await open();
    // The address would answer if asked, so only the host check can stop the request.
    const internal = 'https://169.254.169.254/latest/meta-data';
    ds.files.set(internal, docx('instance credentials'));

    const result = await service.handleCallback(TENANT, DOC, {
      key: key(),
      status: 6,
      url: internal,
      lastsave: '2026-12-08T10:00:00.000Z',
    });

    expect(result).toEqual({ error: 1 });
    expect(meta().head_seq).toBe(1);
    // Two independent layers: the URL is refused outright, and every request is
    // rewritten to the Document Server's own host in any case.
    await expect(oo.download(internal)).rejects.toThrow('unexpected host');
    expect(ds.requested.every((url) => new URL(url).host === new URL(DS).host)).toBe(true);
  });

  it('keeps the file from a failed save as a non-head revision', async () => {
    await open();
    await service.handleCallback(TENANT, DOC, {
      key: key(),
      status: 3,
      url: ds.serve('broken.docx', docx('partial')),
    });

    expect(meta().head_seq).toBe(1);
    expect(meta().failed_saves?.[0]).toMatchObject({ status: 3, recovered_seq: 2 });
    expect((await service.listRevisions(DOC))[1]).toMatchObject({ kind: 'failed-save-recovery', head: false });
  });

  it('keeps the key when a session closes with nothing saved, so late joiners are not split', async () => {
    await open();
    const sessionKey = key();
    await service.handleCallback(TENANT, DOC, { key: sessionKey, status: 4 });

    expect(key()).toBe(sessionKey);
    expect(meta().session.state).toBe('idle');
  });

  it('rotates the key when a session closes after force-saves, and drops anyone on the old key', async () => {
    await open();
    const oldKey = key();
    await service.handleCallback(TENANT, DOC, saved(6, 'e.docx', 'v2', '2026-12-08T10:00:00.000Z'));
    await service.handleCallback(TENANT, DOC, { key: oldKey, status: 4 });
    expect(key()).not.toBe(oldKey);

    await service.handleCallback(TENANT, DOC, {
      key: oldKey,
      status: 1,
      users: [bob.id],
      actions: [{ type: 1, userid: bob.id }],
    });
    expect(ds.commands.at(-1)).toMatchObject({ c: 'drop', key: oldKey, users: [bob.id] });
  });
});

describe('checking a session that is still alive', () => {
  // The Document Server answers `info` only after its own status callback has been
  // handled. If the service asked while holding the document's lock, that callback
  // could never run and both would wait until the request timed out (20 seconds).
  it('lets a second person open the document without waiting on the status callback', async () => {
    await open(alice, 'edit');
    const sessionKey = key();

    const second = await service.editorConfig(TENANT, DOC, bob, 'view');

    expect((second.config as { document: { key: string } }).document.key).toBe(sessionKey);
    expect(ds.commands.filter((c) => c.c === 'info').length).toBe(1);
    expect(second.lostSession).toBeNull();
  });

  it('ignores a "lost" answer about a session that ended while the question was in flight', async () => {
    await open();
    const sessionKey = key();
    // The session closes normally (final save) while `info` is on its way, and the
    // Document Server then reports the key as unknown.
    ds.onInfo = async (forKey) => {
      await service.handleCallback(TENANT, DOC, saved(2, 'final.docx', 'final', '2026-12-08T10:05:00.000Z', forKey));
      ds.sessions.delete(forKey);
    };
    const realFetch = ds.fetch;
    ds.fetch = async (input, init) => {
      const response = await realFetch(input, init);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      return body.c === 'info' ? Response.json({ key: body.key, error: 1 }) : response;
    };
    oo = new OnlyOffice({ publicUrl: DS, jwtSecret: DS_SECRET, fetchImpl: ds.fetch });
    service = makeService();

    const result = await service.editorConfig(TENANT, DOC, bob, 'view');

    // A normal close, not a lost session: no warning, and the head is the final save.
    expect(result.lostSession).toBeNull();
    expect(meta().last_lost_session).toBeUndefined();
    expect(meta().head_seq).toBe(2);
    expect(key()).not.toBe(sessionKey);
  });
});

describe('a session the Document Server has lost', () => {
  it('recovers the undelivered file as the new head and starts a new session', async () => {
    await open();
    const lostKey = key();
    ds.sessions.delete(lostKey); // the server restarted
    ds.forgotten.set(lostKey, ds.serve('forgotten.docx', docx('unsaved work')));

    const result = await service.editorConfig(TENANT, DOC, alice, 'edit');

    expect(meta().head_seq).toBe(2);
    expect(key()).not.toBe(lostKey);
    expect(result.lostSession).toMatchObject({ key: lostKey, recovered_seq: 2 });
    expect((await storage.get('documents/14/revs/2.docx')).toString()).toContain('unsaved work');
    expect(ds.commands.some((c) => c.c === 'deleteForgotten' && c.key === lostKey)).toBe(true);
  });

  it('says so when nothing could be recovered', async () => {
    await open();
    ds.sessions.delete(key());

    const result = await service.editorConfig(TENANT, DOC, alice, 'edit');

    expect(result.lostSession).toMatchObject({ recovered_seq: null, head_seq: 1 });
    expect(meta().head_seq).toBe(1);
  });
});

describe('submission', () => {
  it('saves what is in the editor first, then freezes exactly that revision', async () => {
    await open();
    const sessionKey = key();
    ds.forcesave = (forKey) => {
      // The Document Server answers at once and delivers the file as a callback.
      setTimeout(() => {
        void service.handleCallback(TENANT, DOC, saved(6, 'final.docx', 'final text', '2026-12-08T11:00:00.000Z', forKey));
      }, 20);
      return 0;
    };

    const submitted = await service.submit(TENANT, DOC, alice.id, { waitMs: 2000 });

    expect(submitted.seq).toBe(2);
    expect(meta().submitted).toMatchObject({ seq: 2, sha256: submitted.sha256, by: alice.id });
    expect((await storage.get('documents/14/revs/2.docx')).toString()).toContain('final text');
    // The session is over: a new key, and the people in the old one are dropped.
    expect(key()).not.toBe(sessionKey);
    expect(ds.commands.at(-1)).toMatchObject({ c: 'drop', key: sessionKey, users: [alice.id] });
  });

  it('refuses to submit while a save is still on its way', async () => {
    await open();
    ds.forcesave = () => 0; // accepted, but the callback never arrives

    await expect(service.submit(TENANT, DOC, alice.id, { waitMs: 300 })).rejects.toThrow(DocumentBusyError);
    expect(meta().submitted).toBeUndefined();
  });

  it('submits the head as it stands when nobody has the document open', async () => {
    const submitted = await service.submit(TENANT, DOC, alice.id);

    expect(submitted.seq).toBe(1);
    expect(ds.commands.some((c) => c.c === 'forcesave')).toBe(false);
  });

  it('keeps anything the old session sends afterwards, without changing what was submitted', async () => {
    await open();
    const oldKey = key();
    const submitted = await service.submit(TENANT, DOC, alice.id);

    await service.handleCallback(TENANT, DOC, saved(2, 'late.docx', 'typed after submit', '2026-12-08T12:00:00.000Z', oldKey));

    expect(meta().head_seq).toBe(submitted.seq);
    expect(meta().submitted?.seq).toBe(submitted.seq);
    expect((await service.listRevisions(DOC)).at(-1)).toMatchObject({ head: false, note: 'not head: orphan' });
  });

  it('refuses to submit a revision whose stored bytes no longer match its hash', async () => {
    await service.seed(TENANT, DOC);
    storage.files.set('documents/14/revs/1.docx', docx('tampered'));

    await expect(service.submit(TENANT, DOC, alice.id)).rejects.toThrow(IntegrityError);
  });
});
