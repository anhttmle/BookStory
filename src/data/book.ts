import type { Book, Palette, PaletteId, PresetArtId, Typeface, TypefaceId } from '../types';
import { atlasArt, botanicaArt, solsticeArt } from '../lib/artworks';
import owlUrl from '../assets/owl.webp';

export const STORAGE_KEY = 'bookstory.book.v1';

export const PALETTES: Record<PaletteId, Palette> = {
  vermilion: {
    id: 'vermilion',
    name: 'Vermilion',
    accent: '#c3281d',
    deep: '#965b46',
    bg: '#ffffff',
    ink: '#1c1a18',
    muted: '#786b60',
    rule: '#e7dfd4',
    tint: '#f6ece5',
  },
  evergreen: {
    id: 'evergreen',
    name: 'Evergreen',
    accent: '#1f5c48',
    deep: '#527162',
    bg: '#fbfcf9',
    ink: '#17211d',
    muted: '#66766d',
    rule: '#dfe7df',
    tint: '#e9f0ea',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    accent: '#23509a',
    deep: '#5b6d8f',
    bg: '#fbfcfe',
    ink: '#161c28',
    muted: '#647086',
    rule: '#dde5f0',
    tint: '#e9eff8',
  },
  mulberry: {
    id: 'mulberry',
    name: 'Mulberry',
    accent: '#7d2d59',
    deep: '#8e5d77',
    bg: '#fdfbfc',
    ink: '#231820',
    muted: '#7d6875',
    rule: '#eee0e8',
    tint: '#f6ebf1',
  },
  ochre: {
    id: 'ochre',
    name: 'Saffron',
    accent: '#b16b17',
    deep: '#8a693f',
    bg: '#fffdf8',
    ink: '#221b12',
    muted: '#7e6f5c',
    rule: '#eee3d0',
    tint: '#f9f0e1',
  },
};

export const PALETTE_ORDER: PaletteId[] = ['vermilion', 'evergreen', 'cobalt', 'mulberry', 'ochre'];

export const TYPEFACES: Record<TypefaceId, Typeface> = {
  modern: {
    id: 'modern',
    name: 'Modern',
    hint: 'Archivo',
    family: '"Archivo Variable", "Helvetica Neue", Arial, sans-serif',
    weight: 600,
    letterSpacing: -0.035,
    lineHeight: 0.95,
    maxSize: 95,
    canvasFont: '600 100px "Archivo Variable"',
    blurbWeight: 420,
    blurbLetterSpacing: -0.008,
  },
  classic: {
    id: 'classic',
    name: 'Classic',
    hint: 'DM Serif',
    family: '"DM Serif Display", Georgia, "Times New Roman", serif',
    weight: 400,
    letterSpacing: -0.018,
    lineHeight: 0.98,
    maxSize: 86,
    canvasFont: '400 100px "DM Serif Display"',
    blurbWeight: 400,
    blurbLetterSpacing: -0.004,
  },
  soft: {
    id: 'soft',
    name: 'Soft',
    hint: 'Fraunces',
    family: '"Fraunces Variable", Georgia, "Times New Roman", serif',
    weight: 600,
    letterSpacing: -0.028,
    lineHeight: 0.98,
    maxSize: 86,
    canvasFont: '600 100px "Fraunces Variable"',
    blurbWeight: 480,
    blurbLetterSpacing: -0.006,
  },
};

export const TYPEFACE_ORDER: TypefaceId[] = ['modern', 'classic', 'soft'];

export interface ArtPreset {
  id: PresetArtId;
  name: string;
  swatchBg: string;
  image: (palette: Palette) => string;
}

export const ART_PRESETS: ArtPreset[] = [
  { id: 'owl', name: 'Night owl', swatchBg: '#ffffff', image: () => owlUrl },
  { id: 'solstice', name: 'Solstice', swatchBg: '#fbf5ee', image: solsticeArt },
  { id: 'botanica', name: 'Botanica', swatchBg: '#f7f5ef', image: botanicaArt },
  { id: 'atlas', name: 'Atlas', swatchBg: '#f4f5f4', image: atlasArt },
];

export const OWL_URL = owlUrl;

export function resolveArtwork(book: Pick<Book, 'artwork' | 'palette'>): string {
  const artwork = book.artwork;
  if (artwork.kind === 'custom') return artwork.dataUrl;
  const preset = ART_PRESETS.find((item) => item.id === artwork.id) ?? ART_PRESETS[0];
  return preset.image(PALETTES[book.palette]);
}

export const SAMPLE_MARKDOWN = `# Building with foundation models

Every new software platform begins with a small set of primitives. For personal computing it was the window. For the web it was the link. For AI applications, the primitive is the **foundation model**: a large, general-purpose system that can be adapted to a surprising range of tasks through language.

The shift is subtle but profound. We are no longer only writing rules; we are designing the conditions under which a model can be useful. That discipline — part systems engineering, part product design, part evaluation science — is what we call *AI engineering*.

## From prompt to product

A demo asks, *Can the model do this once?* A product asks, *Can it do this reliably, for everyone, at a cost that makes sense?* The distance between those questions is where most of the work lives.

A useful application is built in layers:

- **The interface** turns intent into clear instructions and gives people a way to recover when something goes wrong.
- **The orchestration layer** retrieves context, calls tools, checks outputs, and decides what happens next.
- **The model layer** supplies language, reasoning, and perception — but it is never the whole system.
- **The evaluation layer** measures quality with real examples, so that changes are driven by evidence rather than vibes.

> The model is the engine, not the car. Users experience the whole vehicle — the steering, the brakes, and the road.

Consider a support assistant for a small online bookstore. Before choosing a model, the team writes down the jobs it must do: find an order, explain a return policy, recommend a next title. Each job becomes a test case. Suddenly the question is no longer "Which model is smartest?" but "Which design gets these jobs done safely?"

## A small example

Here is the simplest useful pattern: give the model a clear role, the context it needs, and a way to say "I don't know."

\`\`\`python
def answer(question, passages, client):
    context = "\\n\\n".join(passages)
    prompt = f"""Answer using only the sources below.
If the answer is missing, say you don't know.

Sources:
{context}

Question: {question}"""
    return client.generate(prompt, temperature=0.2)
\`\`\`

Retrieval supplies the knowledge; the prompt supplies the boundaries. Neither is glamorous, and together they turn a general model into a dependable shop assistant.

## Evaluation is the craft

Teams often begin with a handful of examples and a good deal of intuition. That is a fine place to start, but intuition does not scale. A simple evaluation set — thirty to fifty realistic cases, each with a clear expected behavior — will teach you more than another week of prompt tinkering.

| Layer | Question to ask | What to measure |
| --- | --- | --- |
| Relevance | Did we retrieve the right context? | Hit rate, rank |
| Faithfulness | Is the answer grounded? | Supported claims |
| Experience | Is it clear and fast? | Latency, edits |

Look for failures as carefully as successes. A wrong answer that sounds confident is a design signal: add a citation, ask for clarification, or refuse. The goal is not a model that never errs. It is a system that fails visibly, gracefully, and rarely.

## The human in the loop

The most durable AI products keep people in control. They show their sources. They make uncertainty visible. They let a reader edit, undo, or ask again. Trust is not a feature you add at the end; it is built line by line into the experience.

Foundation models will keep changing. Models will grow cheaper, faster, and more capable. But the craft of turning capability into something useful and trustworthy belongs to the people who design the system around it.

That is the work — and it has only just begun.
`;

export const SAMPLE_BOOK: Book = {
  title: 'AI Engineering',
  blurb: 'Building Applications with Foundation Models',
  author: 'Chip Huyen',
  publisher: "O'Reilly",
  markdown: SAMPLE_MARKDOWN,
  palette: 'vermilion',
  typeface: 'modern',
  artwork: { kind: 'preset', id: 'owl' },
};

export const BLANK_BOOK: Book = {
  title: 'Untitled Story',
  blurb: 'A story waiting to be told',
  author: 'Your Name',
  publisher: 'Independent',
  markdown: `# Chapter one

Start writing your story here. You can use **bold**, *italic*, lists, quotes, tables, code blocks — anything Markdown supports.

> Every book begins with a single sentence.
`,
  palette: 'cobalt',
  typeface: 'modern',
  artwork: { kind: 'preset', id: 'atlas' },
};

export function isBook(value: unknown): value is Book {
  if (!value || typeof value !== 'object') return false;
  const b = value as Record<string, unknown>;
  return (
    typeof b.title === 'string' &&
    typeof b.blurb === 'string' &&
    typeof b.author === 'string' &&
    typeof b.publisher === 'string' &&
    typeof b.markdown === 'string' &&
    typeof b.palette === 'string' &&
    b.palette in PALETTES &&
    typeof b.typeface === 'string' &&
    b.typeface in TYPEFACES &&
    !!b.artwork &&
    typeof b.artwork === 'object' &&
    ((b.artwork as { kind?: string }).kind === 'preset' || (b.artwork as { kind?: string }).kind === 'custom')
  );
}

export function loadStoredBook(): Book {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_BOOK;
    const parsed: unknown = JSON.parse(raw);
    if (isBook(parsed)) {
      // Guard against a missing or unknown preset id from an older draft.
      if (parsed.artwork.kind === 'preset' && !ART_PRESETS.some((a) => a.id === (parsed.artwork as { id: string }).id)) {
        return { ...parsed, artwork: { kind: 'preset', id: 'owl' } };
      }
      return parsed;
    }
  } catch {
    // Ignore malformed drafts and fall back to the sample.
  }
  return SAMPLE_BOOK;
}

export function slugifyFilename(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'bookstory-book'}.pdf`;
}
