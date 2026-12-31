# BookStory

Write a story in Markdown, design a book cover, and export a beautifully typeset PDF — cover, title page, and story pages — right from the browser.

The default sample cover follows the layout in `cover-example.png`: publisher mark, oversized title, blurb, artwork, and author, all editable.

## Getting started

```bash
make install     # npm ci
make setup       # create admin credentials in .env
make stt-setup   # download the speech model (~72 MB, optional)
make dev         # backend + http://localhost:5173
make build       # type-check + production bundle in dist/
make preview     # backend + production build
make test        # backend tests
```

`npm run dev` starts only the editor. The AI and admin features need the backend, which the `make` targets start for you.

Sign in or create an account to use BookStory. Each account keeps its own draft in the browser. The admin area at `#/admin` has a separate login.

The app opens with a sample book pre-loaded so you can see every feature immediately.

## Review and regenerate

- **Agenda** lists the headings in your manuscript. Add comments to any entry.
- Select text on a story page in the preview to comment on that passage.
- **Regenerate** rewrites the whole book, or one section, and sends your comments to the AI. Comments are cleared after a successful regeneration.

## Cover store

Open the **Store** from the top bar. New accounts start with 60 credits and can buy extra artwork, palettes, and typefaces. Credit packs use a demo checkout that adds credits without a real payment. Purchases are stored per account in the database.

## Create a book with AI

1. Copy `.env.example` to `.env` (or run `make setup`) and set `GEMINI_API_KEY` and `GEMINI_MODEL`.
2. Open `http://localhost:5173/#/admin` and log in with `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `.env`.
3. Edit the interview questions, choose the active system prompt, and pick an AI provider.
4. In the editor, choose **Create with AI**, sign up, and answer each question by typing or speaking. **Generate book** opens the result in the editor.

### AI providers

Gemini is the default. OpenAI, Anthropic Claude, and any OpenAI-compatible API (OpenRouter, Groq, Ollama, and others) become selectable once their variables are set in `.env`. See `.env.example` for the full list. Keys are only read by the backend; restart it after editing `.env`.

Accounts, purchases, questions, prompts, and settings are stored in `data/bookstory.db`. Each user can generate 10 books per hour by default (`GENERATE_LIMIT_PER_HOUR`).

### Voice input

Speech is transcribed live on the server with [Gipformer 1.5 Streaming](https://huggingface.co/g-group-ai-lab/gipformer1.5-68M-rnnt-streaming) by G-Group AI Lab, run through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).

- The model recognizes **Vietnamese only** and outputs text without punctuation.
- The model is licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), which **does not permit commercial use**. It is downloaded separately and is not part of this repository.
- Browsers allow microphone access only on `localhost` or over HTTPS. When serving over HTTPS, set `COOKIE_SECURE=true`.

## What you can do

- **Write** — Markdown editor (CodeMirror) with syntax highlighting, a formatting toolbar (bold, italic, headings, quotes, code, lists, divider, link), `⌘B` / `⌘I` / `⌘K` shortcuts, drag-and-drop `.md` import, and live word count.
- **Preview** — see the cover, title page, and fully paginated story pages update as you type. Pages are formatted as a 7 × 9 in trade book with drop caps, pull quotes, tables, code blocks, and automatic page numbers.
- **Design the cover** — every field on the cover is editable:
  | Field | Sample value | Notes |
  | --- | --- | --- |
  | Publisher | `NT-Story` | Printed in the palette's accent colour |
  | Author | `Hoàng Sói` | Bottom-right |
  | Book title | `Cinderella` | Oversized display type, auto-fitted |
  | Blurb | `Story of a wolf` | Under the title |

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
  pages/                  admin and interview pages
  styles/                 base, workspace, cover, story, pages stylesheets
server/                   Express backend: auth, SQLite storage, generation
  llm/                    AI provider adapters
  stt/                    streaming speech-to-text
shared/api.ts             API types and limits shared by client and server
scripts/                  setup and process launcher
```

## Notes

- Your book draft stays in your browser. When you use **Create with AI**, audio is transcribed on the BookStory server and your answers are sent to the configured AI provider. The server does not store audio, answers, or generated books.
- Custom artwork is stored as a data URL alongside the book, which is why uploads are capped at 6 MB.
- PDF pages are rasterised at 3× (2100 × 2700 px) and embedded as high-quality JPEG, so text stays crisp in any PDF viewer.
