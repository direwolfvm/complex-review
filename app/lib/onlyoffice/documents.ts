/**
 * Collaborative documents: editing sessions, immutable revisions and save callbacks.
 *
 * Ported from the cloud.gov demonstration in the shared ONLYOFFICE deployment
 * (demo/backend/docs.js). The rules it established there are kept:
 *
 *  - Review Works owns the document. ONLYOFFICE holds a working copy in memory and
 *    hands saves back through a callback; it is never the system of record.
 *  - The ONLYOFFICE key changes only at session boundaries, so everyone who opens a
 *    document during a session shares one live copy. Force-saves keep the key.
 *  - A callback is acknowledged ({error: 0}) only after the revision, its metadata
 *    and the head pointer are stored. A storage failure answers {error: 1}, which
 *    makes the Document Server keep the file for recovery instead of discarding it.
 *  - Callbacks are idempotent and ordered. A duplicate creates nothing; an older save
 *    never moves the head backwards; nothing delivered is thrown away.
 *
 * Where things live:
 *   document row (Supabase)         head pointer, session key, submitted revision
 *   documents/<id>/revs/<seq>.docx  revision bytes, create-only
 *   documents/<id>/revs/<seq>.json  revision metadata, create-only
 *   documents/<id>/audit/*.json     one record per event, create-only
 */
import crypto from 'node:crypto';
import type { DocumentStorage } from './storage';
import { NotFoundError } from './storage';
import type { OnlyOffice, CallbackPayload, CommandResult } from './client';

export const DOCX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const sha256 = (buffer: Buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
const now = () => new Date().toISOString();

export interface SessionState {
  state: 'idle' | 'open';
  key: string;
  users: string[];
  opened_at?: string;
  last_save_at?: string;
}

export interface LostSession {
  at: string;
  key: string;
  head_seq: number | null;
  last_save_at: string | null;
  recovered_seq: number | null;
}

/** Stored on the document row under `other.onlyoffice`. */
export interface OnlyOfficeMeta {
  epoch: number;
  last_seq: number;
  head_seq: number | null;
  head_sha256: string | null;
  session: SessionState;
  submitted?: { seq: number; sha256: string; at: string; by: string };
  failed_saves?: Array<{ at: string; key: string; status: number; recovered_seq: number | null; error?: string }>;
  last_lost_session?: LostSession | null;
}

export interface Revision {
  document_id: number;
  seq: number;
  sha256: string;
  size: number;
  created_at: string;
  kind: string;
  head: boolean;
  by?: string;
  session_key?: string;
  ds_status?: number;
  ds_last_save?: string | null;
  users?: string[];
  note?: string;
}

/** The slice of a document row this service reads and writes. */
export interface DocumentRecord {
  id: number;
  tenantId: string;
  title: string;
  other: Record<string, unknown> & { onlyoffice?: OnlyOfficeMeta; markdown_content?: string };
}

export interface DocumentRecordStore {
  load(tenantId: string, documentId: number): Promise<DocumentRecord | null>;
  /** Persist `record.other` and mirror the head revision onto the row's standard columns. */
  save(record: DocumentRecord): Promise<void>;
}

type SeededRecord = DocumentRecord & { other: { onlyoffice: OnlyOfficeMeta } };

export interface EditorUser {
  id: string;
  name: string;
}

export type EditorAccess = 'edit' | 'view';

export class DocumentNotFoundError extends Error {}
export class DocumentBusyError extends Error {}
export class CallbackRejectedError extends Error {}
export class IntegrityError extends Error {}

export interface LinkSigner {
  sign(payload: Record<string, unknown>, expiresIn?: string): string;
}

/** What the Document Server said about a session, asked before taking the lock. */
interface SessionProbe {
  key: string;
  lost: boolean;
}

/** Builds the first revision for a document that has none. */
export type Seeder = (record: DocumentRecord) => Promise<{ buffer: Buffer; kind: string }>;

interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export interface DocumentServiceOptions {
  storage: DocumentStorage;
  records: DocumentRecordStore;
  oo: OnlyOffice;
  links: LinkSigner;
  /** Public URL of this app as the Document Server reaches it. */
  appPublicUrl: string;
  seeder: Seeder;
  log?: Logger;
}

const PERMISSIONS: Record<EditorAccess, { mode: 'edit' | 'view'; edit: boolean; review: boolean; comment: boolean }> = {
  edit: { mode: 'edit', edit: true, review: true, comment: true },
  view: { mode: 'view', edit: false, review: false, comment: false },
};

export class DocumentService {
  private readonly storage: DocumentStorage;
  private readonly records: DocumentRecordStore;
  private readonly oo: OnlyOffice;
  private readonly links: LinkSigner;
  private readonly appPublicUrl: string;
  private readonly seeder: Seeder;
  private readonly log: Logger;
  private readonly locks = new Map<number, Promise<void>>();

  constructor({ storage, records, oo, links, appPublicUrl, seeder, log = console }: DocumentServiceOptions) {
    this.storage = storage;
    this.records = records;
    this.oo = oo;
    this.links = links;
    this.appPublicUrl = appPublicUrl.replace(/\/$/, '');
    this.seeder = seeder;
    this.log = log;
  }

  get documentServerUrl() {
    return this.oo.publicUrl;
  }

  /**
   * Serialise every mutation of one document. The lock is in this process's memory,
   * which is why the app must run as a single instance.
   */
  private async withLock<T>(documentId: number, fn: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(documentId) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => (release = resolve));
    const tail = previous.then(() => next);
    this.locks.set(documentId, tail);
    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (this.locks.get(documentId) === tail) this.locks.delete(documentId);
    }
  }

  // ---------- persistence ----------

  private prefix(documentId: number) {
    return `documents/${documentId}`;
  }

  private async audit(documentId: number, event: string, data: Record<string, unknown> = {}) {
    const record = { at: now(), document_id: documentId, event, ...data };
    this.log.info(`[onlyoffice] ${event} document=${documentId} ${JSON.stringify(data)}`);
    try {
      await this.storage.put(
        `${this.prefix(documentId)}/audit/${record.at.replace(/[:.]/g, '')}-${crypto.randomBytes(3).toString('hex')}.json`,
        JSON.stringify(record),
        { createOnly: true, contentType: 'application/json' }
      );
    } catch (err) {
      this.log.error(`[onlyoffice] could not store audit record ${event} for ${documentId}: ${(err as Error).message}`);
    }
  }

  async listRevisions(documentId: number): Promise<Revision[]> {
    const keys = (await this.storage.list(`${this.prefix(documentId)}/revs/`)).filter((key) => key.endsWith('.json'));
    const revisions = await Promise.all(
      keys.map(async (key) => JSON.parse((await this.storage.get(key)).toString('utf8')) as Revision)
    );
    return revisions.sort((a, b) => a.seq - b.seq);
  }

  /** Write an immutable revision: the file first, then its metadata. */
  private async writeRevision(
    record: DocumentRecord,
    meta: OnlyOfficeMeta,
    buffer: Buffer,
    info: Omit<Revision, 'document_id' | 'seq' | 'sha256' | 'size' | 'created_at'>
  ): Promise<Revision> {
    const seq = meta.last_seq + 1;
    const revision: Revision = {
      document_id: record.id,
      seq,
      sha256: sha256(buffer),
      size: buffer.length,
      created_at: now(),
      ...info,
    };
    await this.storage.put(`${this.prefix(record.id)}/revs/${seq}.docx`, buffer, {
      createOnly: true,
      contentType: DOCX_CONTENT_TYPE,
    });
    await this.storage.put(`${this.prefix(record.id)}/revs/${seq}.json`, JSON.stringify(revision, null, 2), {
      createOnly: true,
      contentType: 'application/json',
    });
    meta.last_seq = seq;
    return revision;
  }

  private setHead(meta: OnlyOfficeMeta, revision: Revision) {
    meta.head_seq = revision.seq;
    meta.head_sha256 = revision.sha256;
  }

  /**
   * The key carries the revision the session starts from as well as the epoch, so a
   * key can never be reused for different content even if the pointer were reset.
   */
  private sessionKey(documentId: number, meta: Pick<OnlyOfficeMeta, 'epoch' | 'head_sha256'>) {
    return `rw-${documentId}-${meta.epoch}-${(meta.head_sha256 || 'none').slice(0, 8)}`;
  }

  private rotateKey(documentId: number, meta: OnlyOfficeMeta) {
    meta.epoch += 1;
    meta.session = { state: 'idle', key: this.sessionKey(documentId, meta), users: [] };
  }

  private belongsTo(documentId: number, key: unknown): key is string {
    return typeof key === 'string' && key.startsWith(`rw-${documentId}-`);
  }

  private async load(tenantId: string, documentId: number): Promise<DocumentRecord> {
    const record = await this.records.load(tenantId, documentId);
    if (!record) throw new DocumentNotFoundError('Document not found');
    return record;
  }

  /**
   * Load a document, creating its first revision if it has none. Call inside the lock.
   *
   * A row starts with Markdown: the step template for a new document, or the content
   * a document held before the move to ONLYOFFICE. The seeder turns that into the
   * first .docx revision, and the Markdown is then dropped so there is one copy of
   * the content, not two that can disagree.
   */
  private async loadSeeded(tenantId: string, documentId: number): Promise<SeededRecord> {
    const record = await this.load(tenantId, documentId);
    if (!record.other.onlyoffice) {
      const { buffer, kind } = await this.seeder(record);
      const meta: OnlyOfficeMeta = {
        epoch: 1,
        last_seq: 0,
        head_seq: null,
        head_sha256: null,
        session: { state: 'idle', key: '', users: [] },
      };
      const revision = await this.writeRevision(record, meta, buffer, { kind, head: true });
      this.setHead(meta, revision);
      meta.session.key = this.sessionKey(documentId, meta);

      const { markdown_content: _markdown, hedgedoc_note_id: _note, hedgedoc_url: _url, ...rest } = record.other;
      record.other = { ...rest, onlyoffice: meta };
      await this.records.save(record);
      await this.audit(documentId, 'document.seeded', { kind, seq: revision.seq, sha256: revision.sha256 });
    }
    return record as SeededRecord;
  }

  /** Create the first revision now, rather than on first open. Idempotent. */
  async seed(tenantId: string, documentId: number): Promise<void> {
    await this.withLock(documentId, () => this.loadSeeded(tenantId, documentId));
  }

  // ---------- reading ----------

  /** Bytes of one revision. Used by the Document Server (signed link) and by downloads. */
  async revisionFile(tenantId: string, documentId: number, seq: number): Promise<Buffer> {
    await this.load(tenantId, documentId);
    if (!Number.isInteger(seq) || seq < 1) throw new DocumentNotFoundError('Revision not found');
    try {
      return await this.storage.get(`${this.prefix(documentId)}/revs/${seq}.docx`);
    } catch (err) {
      if (err instanceof NotFoundError) throw new DocumentNotFoundError('Revision not found');
      throw err;
    }
  }

  /** The head revision, with its stored bytes re-checked against the recorded hash. */
  async verifiedHead(tenantId: string, documentId: number): Promise<{ seq: number; sha256: string; buffer: Buffer }> {
    const record = await this.withLock(documentId, () => this.loadSeeded(tenantId, documentId));
    return this.checkHead(record.id, record.other.onlyoffice);
  }

  private async checkHead(documentId: number, meta: OnlyOfficeMeta) {
    if (!meta.head_seq || !meta.head_sha256) throw new IntegrityError('Document has no head revision');
    const buffer = await this.storage.get(`${this.prefix(documentId)}/revs/${meta.head_seq}.docx`);
    if (sha256(buffer) !== meta.head_sha256) {
      throw new IntegrityError('Stored revision failed checksum verification');
    }
    return { seq: meta.head_seq, sha256: meta.head_sha256, buffer };
  }

  // ---------- editor configuration ----------

  /**
   * If we believe a session is open, ask the Document Server whether it still knows
   * the key.
   *
   * Call OUTSIDE the lock. The Document Server answers `info` only after it has
   * delivered a status callback for the key and had its reply, and handling that
   * callback takes the lock. Asked from inside the lock, the two wait on each other
   * until the request times out.
   */
  private async probeSession(tenantId: string, documentId: number): Promise<SessionProbe | null> {
    const record = await this.records.load(tenantId, documentId);
    const session = record?.other.onlyoffice?.session;
    if (!session || session.state !== 'open') return null;

    const info = await this.command({ c: 'info', key: session.key });
    return { key: session.key, lost: info.error === 1 };
  }

  /**
   * Act on a probe: if the Document Server has lost the session (restart, crash, lost
   * final callback), take in any save it could not deliver and rotate the key, so the
   * next editor loads the current head instead of a stale cached copy. Call inside
   * the lock, with a probe taken just before it.
   */
  private async reconcileSession(record: SeededRecord, probe: SessionProbe | null): Promise<void> {
    const meta = record.other.onlyoffice;
    // The session may have ended or been replaced between the probe and the lock.
    if (!probe?.lost || meta.session.state !== 'open' || meta.session.key !== probe.key) return;

    const recovered = await this.recoverForgotten(record, meta).catch(() => null);
    meta.last_lost_session = {
      at: now(),
      key: meta.session.key,
      head_seq: meta.head_seq,
      last_save_at: meta.session.last_save_at || null,
      recovered_seq: recovered ? recovered.seq : null,
    };
    await this.audit(record.id, 'session.lost', { ...meta.last_lost_session });
    this.rotateKey(record.id, meta);
    await this.records.save(record);
  }

  async editorConfig(tenantId: string, documentId: number, user: EditorUser, access: EditorAccess) {
    const probe = await this.probeSession(tenantId, documentId);
    return this.withLock(documentId, async () => {
      const record = await this.loadSeeded(tenantId, documentId);
      const meta = record.other.onlyoffice;
      await this.reconcileSession(record, probe);

      const permissions = PERMISSIONS[access];
      const fileToken = this.links.sign(
        { purpose: 'ds-fetch', tenant: tenantId, document: documentId, seq: meta.head_seq },
        '2h'
      );
      const callbackToken = this.links.sign({ purpose: 'callback', tenant: tenantId, document: documentId });

      const config: Record<string, unknown> = {
        documentType: 'word',
        type: 'desktop',
        document: {
          fileType: 'docx',
          key: meta.session.key,
          title: `${record.title}.docx`,
          url: `${this.appPublicUrl}/api/onlyoffice/files/${documentId}/${meta.head_seq}?t=${fileToken}`,
          permissions: {
            edit: permissions.edit,
            review: permissions.review,
            comment: permissions.comment,
            download: true,
            print: true,
            copy: true,
            chat: false,
            protect: false,
          },
        },
        editorConfig: {
          mode: permissions.mode,
          lang: 'en',
          callbackUrl: `${this.appPublicUrl}/api/onlyoffice/callback/${documentId}?t=${callbackToken}`,
          user: { id: user.id, name: user.name },
          customization: {
            forcesave: true, // the editor's Save button stores a revision straight away
            autosave: true,
            comments: true,
            compactHeader: true,
            plugins: false,
            help: false,
            feedback: false,
            uiTheme: 'theme-light',
          },
          coEditing: { mode: 'fast', change: false },
        },
      };
      config.token = this.oo.signConfig(config);

      await this.audit(documentId, 'editor.config_issued', {
        user: user.id,
        access,
        key: meta.session.key,
        head_seq: meta.head_seq,
      });

      return {
        config,
        documentServerUrl: this.oo.publicUrl,
        access,
        headSeq: meta.head_seq,
        lostSession: meta.last_lost_session || null,
      };
    });
  }

  private async command(body: Record<string, unknown>): Promise<CommandResult> {
    return this.oo.command(body).catch((err: Error) => ({ error: -1, message: err.message }));
  }

  /** Pull the Document Server's "forgotten" file (a save it could not deliver) in as the new head. */
  private async recoverForgotten(record: DocumentRecord, meta: OnlyOfficeMeta): Promise<Revision | null> {
    const key = meta.session.key;
    const forgotten = await this.command({ c: 'getForgotten', key });
    if (forgotten.error !== 0 || !forgotten.url) return null;

    const buffer = await this.oo.download(forgotten.url);
    const revision = await this.writeRevision(record, meta, buffer, {
      kind: 'forgotten-recovery',
      session_key: key,
      head: true,
      note: 'Recovered from the Document Server after a save it could not deliver',
    });
    this.setHead(meta, revision);
    await this.records.save(record);
    await this.command({ c: 'deleteForgotten', key });
    await this.audit(record.id, 'session.forgotten_recovered', { key, seq: revision.seq, sha256: revision.sha256 });
    return revision;
  }

  // ---------- save callback ----------

  /**
   * Handle a verified callback and return the JSON the Document Server expects.
   * Throws only when the callback does not belong to this document.
   */
  async handleCallback(tenantId: string, documentId: number, payload: CallbackPayload): Promise<{ error: 0 | 1 }> {
    return this.withLock(documentId, async () => {
      const record = await this.loadSeeded(tenantId, documentId);
      const meta = record.other.onlyoffice;
      const { key, status } = payload;
      if (!this.belongsTo(documentId, key)) {
        throw new CallbackRejectedError('callback key does not belong to this document');
      }

      const current = key === meta.session.key;
      const users = payload.users || [];
      const base = { key, status, users, lastsave: payload.lastsave || null };

      switch (status) {
        case 1: {
          // People connected or disconnected. The server also sends this in reply to
          // every `info` command, so only real changes are audited.
          let changed = (payload.actions || []).length > 0;
          if (current) {
            const before = [...meta.session.users].sort().join(',');
            if (meta.session.state !== 'open' || before !== [...users].sort().join(',')) changed = true;
            if (meta.session.state !== 'open') meta.session.opened_at = now();
            meta.session.state = 'open';
            meta.session.users = users;
            await this.records.save(record);
          } else {
            // Someone joined under a superseded key and would edit a copy nobody else
            // sees. Drop them so their editor reloads with the current key.
            const joined = (payload.actions || []).filter((action) => action.type === 1).map((action) => action.userid);
            if (joined.length) {
              const dropped = await this.command({ c: 'drop', key, users: joined });
              await this.audit(documentId, 'session.split_detected', { key, current_key: meta.session.key, users: joined, dropped });
            }
          }
          if (changed) await this.audit(documentId, 'callback.editing', { ...base, current });
          return { error: 0 };
        }

        case 2:
        case 6: {
          if (!payload.url) return { error: 1 };
          let buffer: Buffer;
          try {
            buffer = await this.oo.download(payload.url);
          } catch (err) {
            await this.audit(documentId, 'callback.download_failed', { ...base, error: (err as Error).message });
            return { error: 1 };
          }

          const digest = sha256(buffer);
          const revisions = await this.listRevisions(documentId);
          const duplicate = revisions.find(
            (r) => r.session_key === key && r.sha256 === digest && (r.ds_last_save || null) === base.lastsave && r.ds_status === status
          );
          let revision = duplicate;
          let outcome = 'duplicate';

          if (!duplicate) {
            const newerExists =
              !!base.lastsave &&
              revisions.some(
                (r) => r.session_key === key && r.ds_last_save && Date.parse(r.ds_last_save) > Date.parse(base.lastsave!)
              );
            const advanceHead = current && !newerExists;
            outcome = !current ? 'orphan' : newerExists ? 'stale' : 'saved';
            try {
              revision = await this.writeRevision(record, meta, buffer, {
                kind: status === 2 ? 'session-save' : 'forcesave',
                ds_status: status,
                ds_last_save: base.lastsave,
                session_key: key,
                users,
                head: advanceHead,
                ...(advanceHead ? {} : { note: `not head: ${outcome}` }),
              });
            } catch (err) {
              await this.audit(documentId, 'callback.persist_failed', { ...base, error: (err as Error).message });
              return { error: 1 };
            }
            if (advanceHead) {
              this.setHead(meta, revision);
              meta.session.last_save_at = base.lastsave || now();
            }
          } else if (current && duplicate.head && (meta.head_seq || 0) < duplicate.seq) {
            // The revision was written earlier but the pointer update failed; finish it.
            this.setHead(meta, duplicate);
          }

          // The session is over, so the next open starts a new one from the new head.
          if (status === 2 && current) this.rotateKey(documentId, meta);

          try {
            await this.records.save(record);
          } catch (err) {
            await this.audit(documentId, 'callback.persist_failed', { ...base, stage: 'pointer', error: (err as Error).message });
            return { error: 1 };
          }
          await this.audit(documentId, status === 2 ? 'callback.saved' : 'callback.forcesaved', {
            ...base,
            outcome,
            seq: revision!.seq,
            sha256: revision!.sha256,
            head_seq: meta.head_seq,
          });
          return { error: 0 };
        }

        case 3:
        case 7: {
          // The Document Server could not save (3) or force-save (7). Keep whatever it gives us.
          const failure: NonNullable<OnlyOfficeMeta['failed_saves']>[number] = { at: now(), key, status, recovered_seq: null };
          if (payload.url) {
            try {
              const buffer = await this.oo.download(payload.url);
              const revision = await this.writeRevision(record, meta, buffer, {
                kind: 'failed-save-recovery',
                ds_status: status,
                ds_last_save: base.lastsave,
                session_key: key,
                users,
                head: false,
                note: 'The Document Server reported a save error; file kept for manual recovery',
              });
              failure.recovered_seq = revision.seq;
            } catch (err) {
              failure.error = (err as Error).message;
            }
          }
          meta.failed_saves = [...(meta.failed_saves || []), failure].slice(-20);
          if (status === 3 && current) this.rotateKey(documentId, meta);
          await this.records.save(record);
          await this.audit(documentId, 'callback.save_error', { ...base, ...failure });
          return { error: 0 };
        }

        case 4: {
          // Closed with nothing new to save. If the session never produced a revision,
          // the head is what the server loaded and the key stays valid; keeping it
          // avoids splitting someone who is joining right now from those who join
          // later. If force-saves happened, the server's copy under this key is
          // older than the head, so rotate.
          let rotated = false;
          if (current) {
            const revisions = await this.listRevisions(documentId);
            if (revisions.some((r) => r.session_key === key)) {
              this.rotateKey(documentId, meta);
              rotated = true;
            } else {
              meta.session.state = 'idle';
              meta.session.users = [];
            }
            await this.records.save(record);
          }
          await this.audit(documentId, 'callback.closed_no_changes', { ...base, rotated });
          return { error: 0 };
        }

        default:
          await this.audit(documentId, 'callback.unknown_status', base);
          return { error: 0 };
      }
    });
  }

  // ---------- submission ----------

  /**
   * Ask the Document Server to save what is in the open editors, and wait until that
   * save has been stored. Runs outside the lock: the save arrives as a callback,
   * which needs the lock itself.
   */
  private async checkpoint(tenantId: string, documentId: number, waitMs: number) {
    const record = await this.load(tenantId, documentId);
    const meta = record.other.onlyoffice;
    if (!meta || meta.session.state !== 'open') return;

    const before = meta.last_seq;
    const result = await this.command({ c: 'forcesave', key: meta.session.key, userdata: 'submit' });
    // 4: nothing has changed since the last save. 1: the server no longer has the session.
    if (result.error === 4 || result.error === 1) return;
    if (result.error !== 0) {
      throw new DocumentBusyError('The document editor could not save. Try again in a moment.');
    }

    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      const latest = await this.load(tenantId, documentId);
      if ((latest.other.onlyoffice?.last_seq || 0) > before) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new DocumentBusyError('The document editor is still saving. Try again in a moment.');
  }

  /**
   * Freeze the document for submission: save anything in flight, record exactly which
   * revision was submitted, and end the editing session so later typing cannot land in
   * it. Anything the Document Server sends afterwards for the old session is kept as a
   * separate, non-head revision.
   */
  async submit(tenantId: string, documentId: number, userId: string, { waitMs = 20_000 } = {}) {
    await this.withLock(documentId, () => this.loadSeeded(tenantId, documentId));
    await this.checkpoint(tenantId, documentId, waitMs);

    return this.withLock(documentId, async () => {
      const record = await this.loadSeeded(tenantId, documentId);
      const meta = record.other.onlyoffice;
      const head = await this.checkHead(documentId, meta);

      meta.submitted = { seq: head.seq, sha256: head.sha256, at: now(), by: userId };
      const previous = meta.session;
      this.rotateKey(documentId, meta);
      await this.records.save(record);

      let dropped: CommandResult | null = null;
      if (previous.state === 'open' && previous.users.length) {
        dropped = await this.command({ c: 'drop', key: previous.key, users: previous.users });
      }
      await this.audit(documentId, 'document.submitted', { by: userId, seq: head.seq, sha256: head.sha256, dropped });
      return { seq: head.seq, sha256: head.sha256 };
    });
  }
}
