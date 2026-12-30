import DOMPurify from 'dompurify';
import { marked } from 'marked';
import type { Palette, StoryBlock, StoryPageData } from '../types';

export const STORY_CONTENT_W = 536;
export const STORY_CONTENT_H = 722;

type MeasureFn = (html: string) => number;

interface Measurer {
  measure: MeasureFn;
  destroy: () => void;
}

const HEADING_RE = /^h[1-6]$/;

function kindOf(el: Element): string {
  return el.tagName.toLowerCase();
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

export function parseMarkdownToBlocks(markdown: string): StoryBlock[] {
  const source = markdown.trim();
  if (!source) return [];
  const raw = marked.parse(source, { gfm: true, breaks: false, async: false }) as string;
  const clean = DOMPurify.sanitize(raw, { ADD_ATTR: ['target', 'rel'] }) as string;
  const container = document.createElement('div');
  container.innerHTML = clean;
  return Array.from(container.children).map((el, index) => ({
    id: `block-${index}`,
    html: el.outerHTML,
    kind: kindOf(el),
  }));
}

/* ------------------------------------------------------------------ */
/* Measurement host                                                    */
/* ------------------------------------------------------------------ */

function createMeasurer(palette?: Palette): Measurer {
  const host = document.createElement('div');
  host.className = 'pagination-host';
  host.setAttribute('aria-hidden', 'true');
  const probe = document.createElement('div');
  probe.className = 'story-body pagination-probe';
  // Story pages receive the palette as inline custom properties. Mirror them
  // on the probe so palette-driven rules (e.g. table row borders) measure
  // exactly the same as the rendered page.
  if (palette) {
    probe.style.setProperty('--accent', palette.accent);
    probe.style.setProperty('--deep', palette.deep);
    probe.style.setProperty('--ink', palette.ink);
    probe.style.setProperty('--muted', palette.muted);
    probe.style.setProperty('--rule', palette.rule);
    probe.style.setProperty('--tint', palette.tint);
  }
  host.appendChild(probe);
  document.body.appendChild(host);

  const measure: MeasureFn = (html: string) => {
    probe.innerHTML = html;
    const el = probe.firstElementChild as HTMLElement | null;
    if (!el) return 0;
    const style = getComputedStyle(el);
    const height = el.getBoundingClientRect().height;
    const mt = Number.parseFloat(style.marginTop) || 0;
    const mb = Number.parseFloat(style.marginBottom) || 0;
    return height + mt + mb;
  };

  return {
    measure,
    destroy: () => host.remove(),
  };
}

/* ------------------------------------------------------------------ */
/* Splitting helpers                                                   */
/* ------------------------------------------------------------------ */

function collectTextNodes(root: Node): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
}

/** Move a character offset back to the nearest word boundary. */
function wordBoundary(text: string, target: number): number {
  for (let k = Math.min(target, text.length); k > 0; k--) {
    if (/\s/.test(text[k - 1])) return k - 1;
  }
  return target;
}

/**
 * Find the largest prefix of a single wrapper element (p, li, div…) that fits
 * in maxHeight. Inline markup is preserved on both sides of the split.
 */
function splitWrappedElement(
  shell: Element,
  innerHtml: string,
  measure: MeasureFn,
  maxHeight: number,
): { prefix: string; suffix: string } | null {
  const root = shell.cloneNode(false) as HTMLElement;
  root.innerHTML = innerHtml;
  const textNodes = collectTextNodes(root);
  const fullText = textNodes.map((node) => node.nodeValue ?? '').join('');
  if (fullText.trim().length < 2) return null;

  const wrap = (inner: string) => {
    const node = shell.cloneNode(false) as HTMLElement;
    node.innerHTML = inner;
    return node.outerHTML;
  };

  const locate = (target: number): { node: Text; offset: number } | null => {
    let remaining = target;
    for (const node of textNodes) {
      const len = node.nodeValue?.length ?? 0;
      if (remaining <= len) return { node, offset: remaining };
      remaining -= len;
    }
    return null;
  };

  const cutAt = (target: number): { prefix: string; suffix: string } | null => {
    const loc = locate(target);
    if (!loc) return null;
    const prefixRange = document.createRange();
    prefixRange.setStart(root, 0);
    prefixRange.setEnd(loc.node, loc.offset);
    const prefixFrag = prefixRange.cloneContents();
    const prefixBox = document.createElement('div');
    prefixBox.appendChild(prefixFrag);
    const prefixInner = prefixBox.innerHTML;

    const suffixRange = document.createRange();
    suffixRange.setStart(loc.node, loc.offset);
    suffixRange.setEnd(root, root.childNodes.length);
    const suffixFrag = suffixRange.cloneContents();
    const suffixBox = document.createElement('div');
    suffixBox.appendChild(suffixFrag);
    const suffixInner = suffixBox.innerHTML;

    return { prefix: wrap(prefixInner), suffix: wrap(suffixInner) };
  };

  let lo = 1;
  let hi = fullText.length - 1;
  let bestCut = 0;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    let cut = wordBoundary(fullText, mid);
    if (cut < 1) cut = mid;
    if (cut >= fullText.length) {
      hi = mid - 1;
      continue;
    }
    const pieces = cutAt(cut);
    if (!pieces) {
      hi = mid - 1;
      continue;
    }
    if (measure(pieces.prefix) <= maxHeight) {
      bestCut = cut;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (bestCut < 1) bestCut = Math.max(1, Math.floor(fullText.length / 2));
  const pieces = cutAt(bestCut);
  if (!pieces) return null;
  if (!rootText(pieces.prefix) || !rootText(pieces.suffix)) return null;
  return pieces;
}

function rootText(html: string): string {
  const box = document.createElement('div');
  box.innerHTML = html;
  return (box.textContent ?? '').trim();
}

function splitParagraph(block: StoryBlock, measure: MeasureFn, maxHeight: number): StoryBlock[] {
  const box = document.createElement('div');
  box.innerHTML = block.html;
  const p = box.firstElementChild;
  if (!p) return [block];
  const shell = document.createElement('p');
  shell.className = p.className;
  const inner = p.innerHTML;

  const first = splitWrappedElement(shell, inner, measure, maxHeight);
  if (!first) return [block];

  const result: StoryBlock[] = [];
  const prefixBlock: StoryBlock = { id: `${block.id}-a`, html: first.prefix, kind: 'p' };
  result.push(prefixBlock);

  let suffixHtml = first.suffix;
  let counter = 0;
  // The suffix can still be longer than a page.
  while (meter(measure, suffixHtml) > maxHeight + 0.5 && counter < 60) {
    counter++;
    const suffixBox = document.createElement('div');
    suffixBox.innerHTML = suffixHtml;
    const suffixEl = suffixBox.firstElementChild;
    if (!suffixEl) break;
    const more = splitWrappedElement(shell, suffixEl.innerHTML, measure, maxHeight);
    if (!more) break;
    result.push({ id: `${block.id}-s${counter}`, html: more.prefix, kind: 'p' });
    suffixHtml = more.suffix;
  }
  if (rootText(suffixHtml)) {
    result.push({ id: `${block.id}-z`, html: suffixHtml, kind: 'p' });
  }
  return result.length ? result : [block];
}

function meter(measure: MeasureFn, html: string): number {
  return measure(html);
}

function splitPre(block: StoryBlock, measure: MeasureFn, maxHeight: number): StoryBlock[] {
  const box = document.createElement('div');
  box.innerHTML = block.html;
  const pre = box.firstElementChild as HTMLElement | null;
  const code = pre?.querySelector('code');
  if (!pre || !code) return [block];
  const lines = (code.textContent ?? '').split('\n');
  if (lines.length < 2) return [block];
  const className = code.className;

  const makePre = (chunk: string[]) => {
    const preEl = document.createElement('pre');
    const codeEl = document.createElement('code');
    if (className) codeEl.className = className;
    codeEl.textContent = chunk.join('\n');
    preEl.appendChild(codeEl);
    return preEl.outerHTML;
  };

  const result: StoryBlock[] = [];
  let start = 0;
  let part = 0;
  while (start < lines.length) {
    let lo = 1;
    let hi = lines.length - start;
    let best = 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const html = makePre(lines.slice(start, start + mid));
      if (measure(html) <= maxHeight) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    result.push({
      id: `${block.id}-pre${part++}`,
      html: makePre(lines.slice(start, start + best)),
      kind: 'pre',
    });
    start += best;
  }
  return result;
}

function splitList(block: StoryBlock, measure: MeasureFn, maxHeight: number): StoryBlock[] {
  const box = document.createElement('div');
  box.innerHTML = block.html;
  const list = box.firstElementChild as HTMLElement | null;
  if (!list) return [block];
  const ordered = list.tagName.toLowerCase() === 'ol';
  const initialStart = ordered ? Number.parseInt(list.getAttribute('start') ?? '1', 10) || 1 : 1;
  const items = Array.from(list.children).filter((child) => child.tagName.toLowerCase() === 'li') as HTMLElement[];
  if (!items.length) return [block];

  const makeList = (itemsHtml: string[], startNumber: number) => {
    const el = document.createElement(ordered ? 'ol' : 'ul');
    if (list.className) el.className = list.className;
    if (ordered && startNumber !== 1) el.setAttribute('start', String(startNumber));
    el.innerHTML = itemsHtml.join('');
    return el.outerHTML;
  };

  const rawChunks: { html: string; start: number }[] = [];
  let group: string[] = [];
  let groupStart = initialStart;
  let nextNumber = initialStart;

  const flush = () => {
    if (!group.length) return;
    rawChunks.push({ html: makeList(group, groupStart), start: groupStart });
    group = [];
  };

  for (let i = 0; i < items.length; i++) {
    const li = items[i];
    const liHtml = li.outerHTML;
    const trial = makeList([...group, liHtml], groupStart);
    if (measure(trial) <= maxHeight) {
      if (!group.length) groupStart = nextNumber;
      group.push(liHtml);
      nextNumber++;
      continue;
    }
    flush();
    groupStart = nextNumber;
    const single = makeList([liHtml], nextNumber);
    if (measure(single) <= maxHeight) {
      group = [liHtml];
      nextNumber++;
      continue;
    }
    // One item is taller than a page: split its contents across list items.
    // Measure candidate pieces inside the real list wrapper so the list's own
    // margins, padding, and width are part of the calculation.
    const shell = li.cloneNode(false) as HTMLElement;
    const measureItem = (itemHtml: string) => measure(makeList([itemHtml], nextNumber));
    const pieces = splitWrappedElement(shell, li.innerHTML, measureItem, maxHeight);
    if (!pieces) {
      group = [liHtml];
      nextNumber++;
      continue;
    }
    rawChunks.push({ html: makeList([pieces.prefix], nextNumber), start: nextNumber });
    nextNumber++;
    let remaining = pieces.suffix;
    let guard = 0;
    while (remaining && guard < 40) {
      guard++;
      const rb = document.createElement('div');
      rb.innerHTML = remaining;
      const rel = rb.firstElementChild;
      if (!rel) break;
      if (measureItem(remaining) <= maxHeight + 0.5) {
        rawChunks.push({ html: makeList([remaining], nextNumber), start: nextNumber });
        nextNumber++;
        remaining = '';
        break;
      }
      const more = splitWrappedElement(shell, rel.innerHTML, measureItem, maxHeight);
      if (!more) break;
      rawChunks.push({ html: makeList([more.prefix], nextNumber), start: nextNumber });
      nextNumber++;
      remaining = more.suffix;
    }
    if (remaining && rootText(remaining)) {
      rawChunks.push({ html: makeList([remaining], nextNumber), start: nextNumber });
      nextNumber++;
    }
  }
  flush();

  return rawChunks.map((chunk, index) => ({
    id: `${block.id}-list${index}`,
    html: chunk.html,
    kind: ordered ? 'ol' : 'ul',
  }));
}

function splitQuote(block: StoryBlock, measure: MeasureFn, maxHeight: number): StoryBlock[] {
  const box = document.createElement('div');
  box.innerHTML = block.html;
  const quote = box.firstElementChild as HTMLElement | null;
  if (!quote) return [block];
  const children = Array.from(quote.children) as HTMLElement[];
  if (!children.length) return [block];

  const makeQuote = (inner: string) => {
    const el = document.createElement('blockquote');
    if (quote.className) el.className = quote.className;
    el.innerHTML = inner;
    return el.outerHTML;
  };
  // Measure inside the real blockquote so its padding, margins, and narrower
  // measure (larger type) are always part of the fit calculation.
  const measurePiece = (inner: string) => measure(makeQuote(inner));

  const chunks: string[] = [];
  let group: string[] = [];
  const flush = () => {
    if (group.length) chunks.push(makeQuote(group.join('')));
    group = [];
  };

  for (const child of children) {
    const trial = makeQuote([...group, child.outerHTML].join(''));
    if (measure(trial) <= maxHeight) {
      group.push(child.outerHTML);
      continue;
    }
    flush();
    const single = makeQuote(child.outerHTML);
    if (measure(single) <= maxHeight) {
      group = [child.outerHTML];
      continue;
    }
    const childShell = child.cloneNode(false) as Element;
    const pieces = splitWrappedElement(childShell, child.innerHTML, measurePiece, maxHeight);
    if (!pieces) {
      chunks.push(single);
      continue;
    }
    chunks.push(makeQuote(pieces.prefix));
    let remaining = pieces.suffix;
    let guard = 0;
    while (remaining && guard < 40) {
      guard++;
      const rb = document.createElement('div');
      rb.innerHTML = remaining;
      const rel = rb.firstElementChild;
      if (!rel) break;
      if (measurePiece(remaining) <= maxHeight + 0.5) {
        chunks.push(makeQuote(remaining));
        remaining = '';
        break;
      }
      const more = splitWrappedElement(rel.cloneNode(false) as Element, rel.innerHTML, measurePiece, maxHeight);
      if (!more) break;
      chunks.push(makeQuote(more.prefix));
      remaining = more.suffix;
    }
    if (remaining && rootText(remaining)) chunks.push(makeQuote(remaining));
  }
  flush();

  return chunks.map((html, index) => ({
    id: `${block.id}-quote${index}`,
    html,
    kind: 'blockquote',
  }));
}

function splitTable(block: StoryBlock, measure: MeasureFn, maxHeight: number): StoryBlock[] {
  const box = document.createElement('div');
  box.innerHTML = block.html;
  const table = box.firstElementChild as HTMLTableElement | null;
  if (!table) return [block];
  const tbody = table.tBodies[0];
  if (!tbody) return [block];
  const rows = Array.from(tbody.rows);
  if (rows.length < 2) return [block];

  const thead = table.tHead?.outerHTML ?? '';
  const caption = table.caption?.outerHTML ?? '';
  const makeTable = (rowHtml: string[]) =>
    `<table${table.className ? ` class="${escapeHtml(table.className)}"` : ''}>${caption}${thead}<tbody>${rowHtml.join('')}</tbody></table>`;

  const result: StoryBlock[] = [];
  let group: string[] = [];
  const flush = () => {
    if (group.length) result.push({ id: `${block.id}-t${result.length}`, html: makeTable(group), kind: 'table' });
    group = [];
  };

  for (const row of rows) {
    const rowHtml = row.outerHTML;
    if (measure(makeTable([...group, rowHtml])) <= maxHeight) {
      group.push(rowHtml);
    } else {
      flush();
      group.push(rowHtml);
    }
  }
  flush();
  return result.length ? result : [block];
}

function normalizeBlock(block: StoryBlock, measure: MeasureFn, maxHeight: number): StoryBlock[] {
  const h = measure(block.html);
  if (h <= maxHeight + 0.5) return [block];

  switch (block.kind) {
    case 'p':
      return splitParagraph(block, measure, maxHeight);
    case 'pre':
      return splitPre(block, measure, maxHeight);
    case 'ul':
    case 'ol':
      return splitList(block, measure, maxHeight);
    case 'blockquote':
      return splitQuote(block, measure, maxHeight);
    case 'table':
      return splitTable(block, measure, maxHeight);
    case 'div':
    case 'section':
    case 'article': {
      const box = document.createElement('div');
      box.innerHTML = block.html;
      const el = box.firstElementChild;
      if (!el) return [block];
      const pieces = splitWrappedElement(el.cloneNode(false) as Element, el.innerHTML, measure, maxHeight);
      if (!pieces) return [block];
      return [
        { id: `${block.id}-a`, html: pieces.prefix, kind: block.kind },
        { id: `${block.id}-b`, html: pieces.suffix, kind: block.kind },
      ];
    }
    default:
      return [block];
  }
}

/* ------------------------------------------------------------------ */
/* Drop cap                                                            */
/* ------------------------------------------------------------------ */

function applyDropCapToFirstParagraph(blocks: StoryBlock[]): StoryBlock[] {
  const index = blocks.findIndex((block) => block.kind === 'p');
  if (index === -1) return blocks;

  const box = document.createElement('div');
  box.innerHTML = blocks[index].html;
  const p = box.firstElementChild;
  if (!p) return blocks;

  const fullText = (p.textContent ?? '').trim();
  if (fullText.length < 45) return blocks;

  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const value = node.nodeValue ?? '';
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (/\s/.test(ch)) continue;
      // Skip opening quotes/brackets so the drop cap is a real letter.
      if (/[“”"'‘’(\[{]/.test(ch) && i < value.length - 1) continue;
      if (!/[\p{L}\p{N}]/u.test(ch)) continue;

      const before = value.slice(0, i);
      const after = value.slice(i + 1);
      const parent = node.parentNode;
      if (!parent) return blocks;
      if (before) parent.insertBefore(document.createTextNode(before), node);
      const span = document.createElement('span');
      span.className = 'dropcap';
      span.textContent = ch;
      parent.insertBefore(span, node);
      if (after) node.nodeValue = after;
      else parent.removeChild(node);

      const updated = blocks.slice();
      updated[index] = { ...blocks[index], html: p.outerHTML };
      return updated;
    }
    node = walker.nextNode() as Text | null;
  }
  return blocks;
}

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */

function paginateWithMeasure(blocks: StoryBlock[], measure: MeasureFn, maxHeight: number): StoryPageData {
  const normalized: StoryBlock[] = [];
  for (const block of blocks) {
    normalized.push(...normalizeBlock(block, measure, maxHeight));
  }

  const heights = new Map<string, number>();
  const heightOf = (block: StoryBlock) => {
    let h = heights.get(block.id);
    if (h === undefined) {
      h = measure(block.html);
      heights.set(block.id, h);
    }
    return h;
  };

  const pages: StoryPageData = [];
  let current: StoryBlock[] = [];
  let used = 0;

  for (const block of normalized) {
    const h = heightOf(block);
    if (current.length && used + h > maxHeight + 0.5) {
      const carry: StoryBlock[] = [];
      let carryHeight = 0;
      while (current.length && HEADING_RE.test(current[current.length - 1].kind)) {
        const heading = current.pop() as StoryBlock;
        carry.unshift(heading);
        carryHeight += heightOf(heading);
      }
      const carryFits = current.length > 0 && carry.length > 0 && carryHeight + h <= maxHeight + 0.5;
      if (current.length === 0 && carry.length > 0) {
        // The page held only headings. Keep them with this block if possible.
        if (carryHeight + h <= maxHeight + 0.5) {
          current = carry;
          used = carryHeight;
        } else {
          pages.push(carry);
          current = [];
          used = 0;
        }
      } else if (carryFits) {
        pages.push(current);
        current = carry;
        used = carryHeight;
      } else {
        // Put the headings back so nothing is lost, then start a fresh page.
        current.push(...carry);
        pages.push(current);
        current = [];
        used = 0;
      }
    }
    current.push(block);
    used += h;
  }
  if (current.length) pages.push(current);
  if (!pages.length) pages.push([]);
  return pages;
}

/**
 * Parse markdown, add a drop cap to the opening paragraph, and flow the
 * content into fixed 7 × 9 in pages. Runs synchronously against a hidden
 * measurement host that is removed before returning.
 */
export function paginateMarkdown(markdown: string, palette?: Palette): StoryPageData {
  const parsed = parseMarkdownToBlocks(markdown);
  if (!parsed.length) return [[]];
  const withDropCap = applyDropCapToFirstParagraph(parsed);
  const measurer = createMeasurer(palette);
  try {
    return paginateWithMeasure(withDropCap, measurer.measure, STORY_CONTENT_H);
  } finally {
    measurer.destroy();
  }
}
