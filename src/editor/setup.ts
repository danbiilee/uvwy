import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { vim } from '@replit/codemirror-vim';
import { parse } from '../dsl/parser';
import { splitCode } from '../dsl/code-splitter';
import { store } from '../state/store';
import { strudelEngine } from '../audio/strudel-engine';
import { dispatcher, EVENTS, StrudelHighlightData } from '../events/dispatcher';
import { strudelHighlightExtension, dispatchHighlight, dispatchClearHighlights } from './strudel-highlight';
import { letterObjects } from '../visual/letter-objects';

const DEFAULT_CODE = `$: s("[bd <hh 808oh>]*4").gain(0.8)
$: note("c2 g2, e3 g3 b3 d4").sound("sawtooth").lpf(400).gain(0.6).mask("<0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1>")
$: note("[c2 -, e2 - - -]/4").sound("square").lpf(800).gain(0.5)
$: s("[alphabet:20 alphabet:21 alphabet:22 alphabet:24]/4").delay(0.3).gain(0.7)
$: note("e4 g4 b4 d5").sound("sine").lpf(2000).gain(0.6).room(0.7).delay(0.25).mask("<0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1>")
`;

const palHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#ff79c6' },
  { tag: tags.number, color: '#bd93f9' },
  { tag: tags.string, color: '#f1fa8c' },
  { tag: tags.comment, color: '#6272a4', fontStyle: 'italic' },
  { tag: tags.operator, color: '#ff79c6' },
  { tag: tags.variableName, color: '#8be9fd' },
]);

const palTheme = EditorView.theme({
  '&': {
    backgroundColor: 'transparent',
    color: '#f8f8f2',
  },
  '.cm-content': {
    caretColor: '#f8f8f2',
    fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
    fontSize: '14px',
    lineHeight: '1.6',
  },
  '.cm-cursor': {
    borderLeftColor: '#f8f8f2',
    borderLeftWidth: '2px',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: '#6272a4',
    border: 'none',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  '.cm-line': {
    padding: '0 4px',
  },
});

function createEvalKeymap(onEval: () => void) {
  return Prec.highest(
    keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          onEval();
          return true;
        },
      },
    ])
  );
}

let currentEditorView: EditorView | null = null;

export function createEditor(
  container: HTMLElement,
  options: { vimMode?: boolean } = {}
): EditorView {
  const extensions = [
    lineNumbers(),
    highlightActiveLine(),
    history(),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    syntaxHighlighting(palHighlight),
    palTheme,
    strudelHighlightExtension,
    createEvalKeymap(() => {
      evaluateCode(view);
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
      }
    }),
  ];

  if (options.vimMode) {
    extensions.unshift(vim());
  }

  const state = EditorState.create({
    doc: DEFAULT_CODE,
    extensions,
  });

  const view = new EditorView({
    state,
    parent: container,
  });

  currentEditorView = view;

  dispatcher.on(EVENTS.STRUDEL_HIGHLIGHT, (data) => {
    const highlightData = data as StrudelHighlightData;
    const durationMs = highlightData.durationSec * 1000;
    dispatchHighlight(view, highlightData.from, highlightData.to, durationMs);
  });

  evaluateCode(view);

  return view;
}

const DELIMITER = '---';

function calculateStrudelOffset(code: string, strudelCode: string): number {
  const delimiterIndex = code.indexOf(DELIMITER);
  if (delimiterIndex === -1) {
    return 0;
  }

  const afterDelimiter = code.substring(delimiterIndex + DELIMITER.length);
  const strudelStartInAfter = afterDelimiter.indexOf(strudelCode.trim());

  if (strudelStartInAfter === -1) {
    return delimiterIndex + DELIMITER.length;
  }

  return delimiterIndex + DELIMITER.length + strudelStartInAfter;
}

export async function evaluateCode(view?: EditorView): Promise<void> {
  const editorView = view ?? currentEditorView;
  if (!editorView) return;

  letterObjects.clear();

  const code = editorView.state.doc.toString();
  const { palCode, strudelCode } = splitCode(code);
  const currentState = store.getState();

  try {
    if (palCode) {
      const newState = parse(palCode, {
        isPlaying: currentState.isPlaying,
      });
      store.replaceState(newState);
    }

    if (strudelCode && strudelEngine.isReady()) {
      if (editorView) {
        dispatchClearHighlights(editorView);
      }
      const offset = calculateStrudelOffset(code, strudelCode);
      strudelEngine.setStrudelCodeOffset(offset);
      await strudelEngine.evaluate(strudelCode);
    }

    dispatcher.emit(EVENTS.CODE_EVAL, { success: true });
  } catch (e) {
    console.error('Parse error:', e);
    dispatcher.emit(EVENTS.CODE_EVAL, { success: false, error: e });
  }
}

export function getEditorView(): EditorView | null {
  return currentEditorView;
}

export function getDefaultCode(): string {
  return DEFAULT_CODE;
}
