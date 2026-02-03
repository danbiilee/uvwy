import {
  StateEffect,
  StateField,
  RangeSet,
  Range,
} from '@codemirror/state';
import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
} from '@codemirror/view';

interface HighlightEntry {
  from: number;
  to: number;
  expireAt: number;
}

const DEFAULT_HIGHLIGHT_DURATION_MS = 100;

export const addHighlight = StateEffect.define<{ from: number; to: number; durationMs: number }>();
export const clearHighlights = StateEffect.define<void>();
export const removeExpired = StateEffect.define<number>();

const highlightMark = Decoration.mark({
  class: 'strudel-highlight',
});

const highlightField = StateField.define<HighlightEntry[]>({
  create() {
    return [];
  },
  update(highlights, tr) {
    let updated = highlights;

    for (const effect of tr.effects) {
      if (effect.is(clearHighlights)) {
        updated = [];
      } else if (effect.is(addHighlight)) {
        const { from, to, durationMs } = effect.value;
        const now = performance.now();
        const entry: HighlightEntry = {
          from,
          to,
          expireAt: now + (durationMs || DEFAULT_HIGHLIGHT_DURATION_MS),
        };
        updated = [...updated, entry];
      } else if (effect.is(removeExpired)) {
        const now = effect.value;
        updated = updated.filter((h) => h.expireAt > now);
      }
    }

    if (tr.docChanged) {
      updated = updated.map((h) => {
        const newFrom = tr.changes.mapPos(h.from, 1);
        const newTo = tr.changes.mapPos(h.to, -1);
        return { ...h, from: newFrom, to: newTo };
      });
    }

    return updated;
  },
});

function buildDecorations(
  highlights: HighlightEntry[],
  docLength: number
): DecorationSet {
  const now = performance.now();
  const validHighlights = highlights.filter((h) => h.expireAt > now);

  if (validHighlights.length === 0) {
    return Decoration.none;
  }

  const ranges: Range<Decoration>[] = [];

  for (const h of validHighlights) {
    const from = Math.max(0, h.from);
    const to = Math.min(docLength, h.to);
    if (from < to) {
      ranges.push(highlightMark.range(from, to));
    }
  }

  ranges.sort((a, b) => a.from - b.from);

  return RangeSet.of(ranges);
}

const highlightPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    private intervalId: ReturnType<typeof setInterval> | null = null;

    constructor(view: EditorView) {
      const highlights = view.state.field(highlightField);
      this.decorations = buildDecorations(highlights, view.state.doc.length);

      this.intervalId = setInterval(() => {
        this.cleanup(view);
      }, 50);
    }

    update(update: ViewUpdate) {
      const highlights = update.state.field(highlightField);
      this.decorations = buildDecorations(highlights, update.state.doc.length);
    }

    cleanup(view: EditorView) {
      const highlights = view.state.field(highlightField);
      const now = performance.now();
      const hasExpired = highlights.some((h) => h.expireAt <= now);

      if (hasExpired) {
        view.dispatch({
          effects: removeExpired.of(now),
        });
      }
    }

    destroy() {
      if (this.intervalId !== null) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

export const strudelHighlightExtension = [highlightField, highlightPlugin];

export function dispatchHighlight(
  view: EditorView,
  from: number,
  to: number,
  durationMs: number
): void {
  view.dispatch({
    effects: addHighlight.of({ from, to, durationMs }),
  });
}

export function dispatchClearHighlights(view: EditorView): void {
  view.dispatch({
    effects: clearHighlights.of(),
  });
}
