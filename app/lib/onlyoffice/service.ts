import { createSecretClient } from '@/lib/supabase/secret';
import { OnlyOffice } from './client';
import { DocumentService, type Seeder } from './documents';
import { blankDocx, docxFromMarkdown } from './docx';
import { LinkSigner } from './links';
import { SupabaseDocumentRecords } from './records';
import { storageFromEnv } from './storage';

export interface OnlyOfficeSettings {
  publicUrl: string;
  internalUrl?: string;
  jwtSecret: string;
  linkSecret: string;
  appPublicUrl: string;
}

interface UserProvidedService {
  credentials?: { jwt_secret?: string };
}

/**
 * ONLYOFFICE settings from the environment, or null when the Document Server is not
 * configured at all.
 *
 * On cloud.gov the JWT secret comes from the user-provided service the Document Server
 * itself reads, so the two cannot drift apart. A Document Server URL without its
 * secrets is a misconfiguration and throws rather than running unsigned.
 */
export function onlyOfficeSettings(env: NodeJS.ProcessEnv = process.env): OnlyOfficeSettings | null {
  const publicUrl = env.ONLYOFFICE_PUBLIC_URL;
  if (!publicUrl) return null;

  const vcap = JSON.parse(env.VCAP_SERVICES || '{}') as { 'user-provided'?: UserProvidedService[] };
  const bound = (vcap['user-provided'] || []).find((service) => service.credentials?.jwt_secret);
  const jwtSecret = env.ONLYOFFICE_JWT_SECRET || bound?.credentials?.jwt_secret;
  const linkSecret = env.ONLYOFFICE_LINK_SECRET;
  const appPublicUrl = env.ONLYOFFICE_APP_URL || env.NEXT_PUBLIC_APP_BASE_URL;

  if (!jwtSecret) throw new Error('ONLYOFFICE_PUBLIC_URL is set but no ONLYOFFICE JWT secret is available');
  if (!linkSecret) throw new Error('ONLYOFFICE_PUBLIC_URL is set but ONLYOFFICE_LINK_SECRET is missing');
  if (!appPublicUrl) throw new Error('ONLYOFFICE_PUBLIC_URL is set but the app has no public URL (NEXT_PUBLIC_APP_BASE_URL)');

  return { publicUrl, internalUrl: env.ONLYOFFICE_INTERNAL_URL, jwtSecret, linkSecret, appPublicUrl };
}

/** First revision: the Markdown on the row if there is any, otherwise just the title. */
const seedFromRow: Seeder = async (record) => {
  const markdown = typeof record.other.markdown_content === 'string' ? record.other.markdown_content.trim() : '';
  return markdown
    ? { buffer: await docxFromMarkdown(record.title, markdown), kind: 'markdown-conversion' }
    : { buffer: await blankDocx(record.title), kind: 'blank' };
};

export interface DocumentServices {
  documents: DocumentService;
  links: LinkSigner;
  oo: OnlyOffice;
}

// Per-document locks live inside DocumentService, so there must be exactly one of them
// in the process. Next.js can evaluate a module more than once across route bundles;
// globalThis is the one place they all share.
const globalStore = globalThis as typeof globalThis & { __reviewWorksDocuments?: DocumentServices };

/** The document services, or null when ONLYOFFICE is not configured. */
export function getDocumentServices(): DocumentServices | null {
  if (globalStore.__reviewWorksDocuments) return globalStore.__reviewWorksDocuments;

  const settings = onlyOfficeSettings();
  if (!settings) return null;

  const oo = new OnlyOffice(settings);
  const links = new LinkSigner(settings.linkSecret);
  const documents = new DocumentService({
    storage: storageFromEnv(),
    records: new SupabaseDocumentRecords(createSecretClient()),
    oo,
    links,
    appPublicUrl: settings.appPublicUrl,
    seeder: seedFromRow,
  });

  globalStore.__reviewWorksDocuments = { documents, links, oo };
  return globalStore.__reviewWorksDocuments;
}

/**
 * The document services for a request handler: null when ONLYOFFICE is not configured
 * *or* is configured wrongly. A broken configuration is logged and treated as "no
 * editor" so that it takes down document editing only, not every route that touches a
 * case.
 */
export function findDocumentServices(): DocumentServices | null {
  try {
    return getDocumentServices();
  } catch (err) {
    console.error('Document services are misconfigured:', err);
    return null;
  }
}
