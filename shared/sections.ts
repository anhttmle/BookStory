export interface Section {
  /** Heading text without Markdown markers. */
  title: string;
  level: number;
  /** Character offsets of the section in the Markdown source. */
  start: number;
  end: number;
}

const plain = (heading: string) =>
  heading
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`~]/g, '')
    .replace(/(^|\s)_+|_+(?=\s|$)/g, '$1')
    .trim();

/**
 * Splits Markdown into sections at headings outside code fences.
 * Text before the first heading is not part of any section.
 */
export function splitSections(markdown: string): Section[] {
  const sections: Section[] = [];
  let offset = 0;
  let fenced = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = fenced ? null : /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) {
      const previous = sections[sections.length - 1];
      if (previous) previous.end = offset;
      sections.push({ title: plain(match[2]), level: match[1].length, start: offset, end: markdown.length });
    }
    offset += line.length + 1;
  }
  return sections;
}

/** Replaces one section, keeping the blank lines that separated it from its neighbours. */
export function replaceSection(markdown: string, section: Section, replacement: string) {
  const original = markdown.slice(section.start, section.end);
  const trailing = /\n*$/.exec(original)![0];
  const body = replacement.trim();
  return markdown.slice(0, section.start) + body + (section.end < markdown.length ? trailing || '\n\n' : '\n') + markdown.slice(section.end);
}
