import { BLANK_BOOK, SAMPLE_BOOK } from '../data/book';
import type { Book } from '../types';

/** Title from the first Markdown heading, without inline formatting. */
export function titleFromMarkdown(markdown: string): string {
  let fenced = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const match = /^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const title = match[1]
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*`~]/g, '')
      .replace(/(^|\s)_+|_+(?=\s|$)/g, '$1')
      .trim();
    if (title) return title.slice(0, 90);
  }
  return BLANK_BOOK.title;
}

const same = (a: Book, b: Book) => JSON.stringify(a) === JSON.stringify(b);

export const isUntouchedBook = (book: Book) => same(book, SAMPLE_BOOK) || same(book, BLANK_BOOK);

export function applyGenerated(book: Book, markdown: string): Book {
  const base = isUntouchedBook(book) ? { ...BLANK_BOOK, blurb: '', palette: book.palette, typeface: book.typeface } : book;
  return { ...base, title: titleFromMarkdown(markdown), markdown };
}
