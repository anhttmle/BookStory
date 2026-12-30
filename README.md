# BookStory

Write a story in Markdown, design a book cover, and export a beautifully typeset PDF — cover, title page, and story pages — right from the browser.

The default sample cover follows the layout in `cover-example.png`: publisher mark, oversized title, blurb, artwork, and author, all editable.

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production bundle in dist/
npm run preview  # serve the production build
```

The app opens with a sample book pre-loaded so you can see every feature immediately.

## What you can do

- **Write** — Markdown editor (CodeMirror) with syntax highlighting, a formatting toolbar (bold, italic, headings, quotes, code, lists, divider, link), `⌘B` / `⌘I` / `⌘K` shortcuts, drag-and-drop `.md` import, and live word count.
- **Preview** — see the cover, title page, and fully paginated story pages update as you type. Pages are formatted as a 7 × 9 in trade book with drop caps, pull quotes, tables, code blocks, and automatic page numbers.
- **Design the cover** — every field on the cover is editable:
  | Field | Sample value | Notes |
  | --- | --- | --- |
  | Publisher | `O'Reilly` | Printed in the palette's accent colour |
  | Author | `Chip Huyen` | Bottom-right |
  | Book title | `AI Engineering` | Oversized display type, auto-fitted |
  | Blurb | `Building Applications with Foundation Models` | Under the title |

  Plus three typefaces (Modern, Classic, Soft), six colour palettes, three built-in artworks (Solstice, Botanica, Atlas), the owl plate, and your own artwork upload (PNG, JPG, SVG, WebP up to 6 MB). A **Shuffle** button rolls a fresh combination.
- **Read** — a full-screen reading preview with page-turn navigation (arrow keys, click, buttons, thumbnails), and an "All pages" sheet on phones.
- **Export PDF** — renders every page at 3× resolution into a 504 × 648 pt (7 × 9 in) PDF, named after your title. The export dialog shows progress, handles errors with retry, and offers the finished PDF to download again or open in a new tab.

Your book (text, cover fields, palette, typeface, artwork) is saved automatically to `localStorage`, so a reload picks up where you left off. Use the project menu to start a blank book, reload the sample, or download the manuscript as Markdown.

## Tech stack

- Vite + React + TypeScript
- `@uiw/react-codemirror` with the Markdown language pack
- `marked` + `dompurify` for safe Markdown rendering
- `html-to-image` + `jspdf` for the PDF press (loaded on demand)
- `lucide-react` icons and bundled `@fontsource` webfonts (Manrope, Fraunces, Newsreader, Archivo, DM Serif Display, JetBrains Mono)

## Project layout

```
src/
  App.tsx                 app state, autosave, import/export handlers
  data/book.ts            palettes, typefaces, art presets, sample book, storage
  lib/
    markdown.ts           Markdown parsing and page pagination engine
    cover.ts              cover title/blurb/publisher sizing
    artworks.ts           original SVG cover plates
    exportPdf.tsx         offscreen render → jsPDF pipeline
  components/
    EditorPanel.tsx       Markdown editor, toolbar, import/drop
    PreviewStage.tsx      scaled page preview with cover / inside tabs
    CoverStudio.tsx       cover fields, palette, typeface, artwork
    Pages.tsx             CoverPage, TitlePage, StoryPage, ExportBook
    ReaderOverlay.tsx     full-screen reading preview
    ExportOverlay.tsx     export progress / success / error dialog
    TopBar.tsx, ConfirmDialog.tsx, Toast.tsx, PageScaler.tsx
  styles/                 base, workspace, cover, story stylesheets
```

## Notes

- All data stays in your browser; nothing is uploaded anywhere.
- Custom artwork is stored as a data URL alongside the book, which is why uploads are capped at 6 MB.
- PDF pages are rasterised at 3× (2100 × 2700 px) and embedded as high-quality JPEG, so text stays crisp in any PDF viewer.
