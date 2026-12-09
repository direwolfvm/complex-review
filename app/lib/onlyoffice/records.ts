import type { SupabaseClient } from '@supabase/supabase-js';
import type { DocumentRecord, DocumentRecordStore } from './documents';

/**
 * Document rows in the shared Supabase project.
 *
 * The head revision is mirrored onto the standard's own columns (`revision_no`,
 * `document_files`), so a reader of the table who knows nothing about ONLYOFFICE can
 * still see which revision is current and verify it.
 */
export class SupabaseDocumentRecords implements DocumentRecordStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private readonly db: SupabaseClient<any>) {}

  async load(tenantId: string, documentId: number): Promise<DocumentRecord | null> {
    const { data, error } = await this.db
      .from('document')
      .select('id, title, other')
      .eq('id', documentId)
      .eq('tenant_id', tenantId)
      .single();

    if (error || !data) return null;

    return {
      id: data.id as number,
      tenantId,
      title: (data.title as string) || 'Untitled',
      other: (data.other as DocumentRecord['other']) || {},
    };
  }

  async save(record: DocumentRecord): Promise<void> {
    const meta = record.other.onlyoffice;
    const { error } = await this.db
      .from('document')
      .update({
        other: record.other,
        revision_no: meta?.head_seq ?? null,
        document_files: meta?.head_seq
          ? [{ revision: meta.head_seq, format: 'docx', sha256: meta.head_sha256 }]
          : null,
      })
      .eq('id', record.id)
      .eq('tenant_id', record.tenantId);

    // A callback must not be acknowledged unless the pointer was really stored.
    if (error) throw new Error(`could not update document ${record.id}: ${error.message}`);
  }
}
