/**
 * Starting .docx content for case documents.
 *
 * ONLYOFFICE edits Word files, so each document's first revision is generated here
 * from the Markdown on its row: the step template for a new document, or the content
 * a document held before the move to ONLYOFFICE.
 */
import { Document as Docx, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

interface Block {
  type: 'h1' | 'h2' | 'h3' | 'paragraph' | 'bullet';
  text: string;
}

const HEADINGS = {
  h1: HeadingLevel.HEADING_1,
  h2: HeadingLevel.HEADING_2,
  h3: HeadingLevel.HEADING_3,
} as const;

/** `**bold**` and `*italic*` runs; everything else is plain text. */
function runs(text: string): TextRun[] {
  return text
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) return new TextRun({ text: part.slice(2, -2), bold: true });
      if (part.startsWith('*') && part.endsWith('*')) return new TextRun({ text: part.slice(1, -1), italics: true });
      return new TextRun(part);
    });
}

function render(title: string, blocks: Block[]): Promise<Buffer> {
  const children = blocks.map((block) => {
    if (block.type === 'paragraph') return new Paragraph({ children: runs(block.text) });
    if (block.type === 'bullet') return new Paragraph({ children: runs(block.text), bullet: { level: 0 } });
    return new Paragraph({ text: block.text, heading: HEADINGS[block.type] });
  });
  return Packer.toBuffer(new Docx({ creator: 'Review Works', title, sections: [{ children }] }));
}

/**
 * Parse the small Markdown subset the old editor produced: `#` headings, `-`/`*`
 * bullets and paragraphs. Anything else passes through as paragraph text, so no
 * content is dropped even when its formatting is not understood.
 */
export function markdownBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      const level = heading[1].length;
      blocks.push({ type: level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3', text: heading[2] });
    } else if (bullet) {
      flush();
      blocks.push({ type: 'bullet', text: bullet[1] });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

export function docxFromMarkdown(title: string, markdown: string): Promise<Buffer> {
  return render(title, markdownBlocks(markdown));
}

/** A document with only its title, for a row that has no content to start from. */
export function blankDocx(title: string): Promise<Buffer> {
  return render(title, [{ type: 'h1', text: title }]);
}
