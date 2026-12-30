import { useMemo, useRef, useState } from 'react';
import CodeMirror, { ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { markdown as markdownLanguageSupport, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import {
  Bold,
  Code,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Upload,
} from 'lucide-react';

const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: 'transparent',
      color: '#2b251f',
      fontSize: '13.5px',
    },
    '.cm-scroller': {
      fontFamily: '"JetBrains Mono Variable", "SFMono-Regular", Consolas, monospace',
      lineHeight: '1.8',
      padding: '16px 0 32px',
      overflow: 'auto',
      scrollbarWidth: 'thin',
      scrollbarColor: 'rgba(90, 74, 58, 0.25) transparent',
    },
    '.cm-content': {
      padding: '0 22px 0 6px',
      caretColor: '#c4492d',
    },
    '.cm-line': {
      padding: '0 8px',
    },
    '.cm-gutters': {
      backgroundColor: 'transparent',
      border: 'none',
      color: '#b6a998',
      paddingLeft: '12px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 10px 0 4px',
      fontSize: '11px',
      fontWeight: '500',
      minWidth: '32px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(196, 73, 45, 0.045)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'transparent',
      color: '#c4492d',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(196, 73, 45, 0.17) !important',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#c4492d',
      borderLeftWidth: '1.5px',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(196, 73, 45, 0.1)',
      outline: 'none',
    },
    '.cm-searchMatch': {
      backgroundColor: 'rgba(196, 73, 45, 0.16)',
      outline: '1px solid rgba(196, 73, 45, 0.35)',
    },
  },
  { dark: false },
);

const markdownHighlight = HighlightStyle.define([
  { tag: tags.heading1, color: '#1c1814', fontWeight: '750' },
  { tag: [tags.heading2, tags.heading3, tags.heading4, tags.heading5, tags.heading6], color: '#1c1814', fontWeight: '700' },
  { tag: tags.strong, color: '#1c1814', fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic', color: '#56483d' },
  { tag: tags.link, color: '#a2462b', textDecoration: 'underline', textUnderlineOffset: '3px' },
  { tag: tags.url, color: '#968777' },
  { tag: tags.monospace, color: '#ad452a', backgroundColor: 'rgba(196, 73, 45, 0.07)', borderRadius: '3px' },
  { tag: tags.quote, color: '#7c6e60', fontStyle: 'italic' },
  { tag: tags.list, color: '#3a332c' },
  { tag: tags.contentSeparator, color: '#c4492d', fontWeight: '700' },
  { tag: tags.labelName, color: '#968777' },
  { tag: tags.comment, color: '#a19586', fontStyle: 'italic' },
  { tag: tags.processingInstruction, color: '#c79282' },
]);

interface ToolbarButton {
  label: string;
  icon: React.ReactNode;
  action: () => void;
  shortcut?: string;
}

export function EditorPanel({
  markdown,
  onChange,
  onImportFile,
  onNotify,
}: {
  markdown: string;
  onChange: (value: string) => void;
  onImportFile: (file: File) => void;
  onNotify: (message: string) => void;
}) {
  const editorRef = useRef<ReactCodeMirrorRef>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const shortcutsRef = useRef<{ bold: () => void; italic: () => void; link: () => void }>({
    bold: () => {},
    italic: () => {},
    link: () => {},
  });

  const extensions = useMemo(
    () => [
      Prec.highest(
        keymap.of([
          { key: 'Mod-b', run: () => (shortcutsRef.current.bold(), true) },
          { key: 'Mod-i', run: () => (shortcutsRef.current.italic(), true) },
          { key: 'Mod-k', run: () => (shortcutsRef.current.link(), true) },
        ]),
      ),
      markdownLanguageSupport({ base: markdownLanguage, codeLanguages: languages }),
      EditorView.lineWrapping,
      editorTheme,
      syntaxHighlighting(markdownHighlight),
      EditorView.contentAttributes.of({
        'aria-label': 'Manuscript editor — write your story in Markdown',
        spellcheck: 'true',
      }),
    ],
    [],
  );

  const stats = useMemo(() => {
    const text = markdown.replace(/[#>*_`~\-|\[\]()]/g, ' ');
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const characters = markdown.length;
    const minutes = words === 0 ? 0 : Math.max(1, Math.round(words / 200));
    return { words, characters, minutes };
  }, [markdown]);

  const applyChange = (changes: { from: number; to: number; insert: string }, selection?: { anchor: number; head?: number }) => {
    const view = editorRef.current?.view;
    if (!view) return;
    view.dispatch({
      changes,
      selection: selection ? { anchor: selection.anchor, head: selection.head ?? selection.anchor } : undefined,
      scrollIntoView: true,
    });
    view.focus();
  };

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const view = editorRef.current?.view;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to) || placeholder;
    applyChange(
      { from, to, insert: `${before}${selected}${after}` },
      { anchor: from + before.length, head: from + before.length + selected.length },
    );
  };

  const toggleLinePrefix = (prefix: string) => {
    const view = editorRef.current?.view;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const firstLine = view.state.doc.lineAt(from);
    const lastLine = view.state.doc.lineAt(to);
    const changes: { from: number; to: number; insert: string }[] = [];
    let touched = 0;

    for (let lineNo = firstLine.number; lineNo <= lastLine.number; lineNo++) {
      const line = view.state.doc.line(lineNo);
      if (line.text.startsWith(prefix)) {
        changes.push({ from: line.from, to: line.from + prefix.length, insert: '' });
      } else if (line.text.trim().length > 0 || lineNo === firstLine.number) {
        changes.push({ from: line.from, to: line.from, insert: prefix });
        touched = prefix.length;
      }
    }
    if (!changes.length) return;
    if (changes.length === 1) {
      const change = changes[0];
      applyChange(change, { anchor: Math.max(change.from, from + (change.insert ? touched : change.insert === '' ? -prefix.length : 0)) });
    } else {
      view.dispatch({ changes });
      view.focus();
    }
  };

  const insertText = (text: string, cursorBack = 0) => {
    const view = editorRef.current?.view;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    applyChange({ from, to, insert: text }, { anchor: from + text.length - cursorBack });
  };

  const wrapCode = () => {
    const view = editorRef.current?.view;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    if (selected.includes('\n') || !selected) {
      const body = selected || 'your code here';
      const insert = `\`\`\`\n${body}\n\`\`\``;
      applyChange(
        { from, to, insert },
        { anchor: from + 4, head: from + 4 + body.length },
      );
    } else {
      wrapSelection('`', '`', 'code');
    }
  };

  shortcutsRef.current = {
    bold: () => wrapSelection('**', '**', 'bold text'),
    italic: () => wrapSelection('*', '*', 'italic text'),
    link: () => wrapSelection('[', '](https://)', 'link text'),
  };

  const toolbar: ToolbarButton[] = [
    { label: 'Bold', shortcut: '⌘B', icon: <Bold size={15} />, action: shortcutsRef.current.bold },
    { label: 'Italic', shortcut: '⌘I', icon: <Italic size={15} />, action: shortcutsRef.current.italic },
    { label: 'Heading', icon: <Heading2 size={16} />, action: () => toggleLinePrefix('## ') },
    { label: 'Quote', icon: <Quote size={15} />, action: () => toggleLinePrefix('> ') },
    { label: 'Code', icon: <Code size={15} />, action: wrapCode },
    { label: 'Bulleted list', icon: <List size={16} />, action: () => toggleLinePrefix('- ') },
    { label: 'Numbered list', icon: <ListOrdered size={16} />, action: () => toggleLinePrefix('1. ') },
    { label: 'Divider', icon: <Minus size={16} />, action: () => insertText('\n\n---\n\n') },
    { label: 'Link', shortcut: '⌘K', icon: <LinkIcon size={15} />, action: shortcutsRef.current.link },
  ];

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const ok = /\.(md|markdown|txt)$/i.test(file.name) || /markdown|text\/plain/.test(file.type);
    if (!ok) {
      onNotify('That doesn’t look like a Markdown file. Try a .md or .txt file.');
      return;
    }
    if (file.size > 2_000_000) {
      onNotify('That file is over 2 MB — too large to import here.');
      return;
    }
    onImportFile(file);
  };

  return (
    <section
      className={`panel editor-panel${dragging ? ' editor-panel--dragging' : ''}`}
      aria-label="Manuscript editor"
      onDragEnter={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDragLeave={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        handleFile(event.dataTransfer.files[0]);
      }}
    >
      <header className="editor-head">
        <div className="panel-heading">
          <span className="panel-heading__dot" aria-hidden="true" />
          <span className="panel-heading__label">Manuscript</span>
          <span className="panel-heading__tag">Markdown</span>
        </div>
        <div className="editor-head__actions">
          <button className="btn btn--quiet btn--small" type="button" onClick={() => inputRef.current?.click()}>
            <Upload size={14} strokeWidth={2} />
            Import .md
          </button>
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={(event) => {
              handleFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
      </header>

      <div className="editor-toolbar" role="toolbar" aria-label="Markdown formatting">
        {toolbar.map((button) => (
          <button
            key={button.label}
            type="button"
            className="tool-btn"
            title={button.shortcut ? `${button.label} (${button.shortcut})` : button.label}
            aria-label={button.label}
            onClick={button.action}
          >
            {button.icon}
          </button>
        ))}
      </div>

      <div className="editor-cm">
        <CodeMirror
          ref={editorRef}
          value={markdown}
          height="100%"
          theme="none"
          extensions={extensions}
          onChange={onChange}
          indentWithTab
          placeholder="Once upon a time… write your story in Markdown."
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            highlightActiveLine: true,
            highlightActiveLineGutter: true,
            autocompletion: false,
            closeBrackets: false,
            bracketMatching: true,
            highlightSelectionMatches: false,
            foldKeymap: false,
            lintKeymap: false,
            searchKeymap: true,
          }}
        />
      </div>

      <footer className="editor-foot">
        <div className="editor-foot__stats">
          <span>
            <strong>{stats.words.toLocaleString()}</strong> words
          </span>
          <span className="editor-foot__sep" aria-hidden="true" />
          <span>{stats.minutes === 0 ? '—' : `${stats.minutes} min`} read</span>
        </div>
        <span className="editor-foot__hint">Drop a .md file anywhere</span>
      </footer>

      {dragging && (
        <div className="drop-overlay">
          <div className="drop-overlay__card">
            <Upload size={24} />
            <strong>Drop to import</strong>
            <span>Your story replaces the manuscript</span>
          </div>
        </div>
      )}
    </section>
  );
}
