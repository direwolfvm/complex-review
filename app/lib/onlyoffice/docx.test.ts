import { describe, it, expect } from 'vitest';
import { markdownBlocks, docxFromMarkdown, blankDocx } from './docx';

describe('markdownBlocks', () => {
  it('reads headings, bullets and paragraphs', () => {
    const blocks = markdownBlocks('# Title\n\n## Summary\nFirst line\nsecond line\n\n- one\n* two\n\n#### Deep');

    expect(blocks).toEqual([
      { type: 'h1', text: 'Title' },
      { type: 'h2', text: 'Summary' },
      { type: 'paragraph', text: 'First line second line' },
      { type: 'bullet', text: 'one' },
      { type: 'bullet', text: 'two' },
      { type: 'h3', text: 'Deep' },
    ]);
  });

  // Formatting it does not understand must still come through as text: this conversion
  // runs once and the Markdown is deleted afterwards.
  it('keeps content whose formatting it does not understand', () => {
    const blocks = markdownBlocks('> a quote\n\n| a | b |\n\n1. numbered');
    expect(blocks.map((b) => b.text)).toEqual(['> a quote', '| a | b |', '1. numbered']);
  });

  it('copes with Windows line endings', () => {
    expect(markdownBlocks('# A\r\n\r\ntext\r\n')).toEqual([
      { type: 'h1', text: 'A' },
      { type: 'paragraph', text: 'text' },
    ]);
  });
});

describe('generated files', () => {
  it('are Word documents', async () => {
    for (const buffer of [await docxFromMarkdown('Draft', '# Draft\n\nBody **bold**'), await blankDocx('Empty')]) {
      // A .docx is a zip archive; "PK" is the zip signature.
      expect(buffer.subarray(0, 2).toString()).toBe('PK');
      expect(buffer.length).toBeGreaterThan(1000);
    }
  });
});
