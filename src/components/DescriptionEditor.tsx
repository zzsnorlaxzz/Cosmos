import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import { Annotation, Compartment, EditorState, StateField } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, keymap, placeholder, type DecorationSet } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, isolateHistory } from '@codemirror/commands';
import katex from 'katex';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMath from 'remark-math';

export interface FormulaSelection {
  start: number;
  end: number;
  initialValue: string;
  display?: boolean;
}

export interface DescriptionEditorHandle {
  selection: () => { start: number; end: number } | undefined;
  focusRange: (start: number, end: number) => void;
}

interface Props {
  ref: Ref<DescriptionEditorHandle>;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onCursor: (position: number | null) => void;
  onEditFormula: (formula: FormulaSelection) => void;
}

const markdown = unified().use(remarkParse).use(remarkMath);
const externalChange = Annotation.define<boolean>();

class FormulaWidget extends WidgetType {
  constructor(readonly formula: FormulaSelection, readonly edit: (formula: FormulaSelection) => void) { super(); }

  eq(other: FormulaWidget) {
    const left = this.formula;
    const right = other.formula;
    return left.start === right.start && left.end === right.end && left.initialValue === right.initialValue && left.display === right.display;
  }

  toDOM() {
    const { initialValue: latex, display } = this.formula;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'description-math' + (display ? ' description-math-block' : '');
    button.title = '수식 수정';
    button.setAttribute('aria-label', '수식 수정: ' + latex);
    button.innerHTML = katex.renderToString(latex, { displayMode: display, trust: false, throwOnError: false, strict: 'ignore' });
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      this.edit(this.formula);
    });
    return button;
  }
}

type MathTree = {
  type: string;
  value?: string;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: MathTree[];
};

function mathDecorations(state: EditorState, edit: (formula: FormulaSelection) => void) {
  const source = state.doc.toString();
  if (!source.includes('$')) return Decoration.none;
  const ranges: ReturnType<Decoration['range']>[] = [];
  function visit(node: MathTree) {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if ((node.type === 'math' || node.type === 'inlineMath') && node.value && start !== undefined && end !== undefined) {
      const display = node.type === 'math';
      const widget = new FormulaWidget({ start, end, initialValue: node.value, display }, edit);
      const block = display && state.doc.lineAt(start).from === start;
      ranges.push(Decoration.replace({ widget, block, inclusive: false }).range(start, end));
    }
    node.children?.forEach(visit);
  }
  visit(markdown.parse(source));
  return Decoration.set(ranges, true);
}

function changesFromValue(oldValue: string, nextValue: string) {
  let start = 0;
  let oldEnd = oldValue.length;
  let nextEnd = nextValue.length;
  while (start < oldEnd && start < nextEnd && oldValue[start] === nextValue[start]) start++;
  while (start < oldEnd && start < nextEnd && oldValue[oldEnd - 1] === nextValue[nextEnd - 1]) {
    oldEnd--;
    nextEnd--;
  }
  return { from: start, to: oldEnd, insert: nextValue.slice(start, nextEnd) };
}

const editable = (disabled: boolean) => [EditorState.readOnly.of(disabled), EditorView.editable.of(!disabled)];

export default function DescriptionEditor({ ref, value, disabled, onChange, onCursor, onEditFormula }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>(null);
  const access = useRef(new Compartment()).current;
  const initialValue = useRef(value).current;
  const callbacks = useRef({ onChange, onCursor, onEditFormula });
  useLayoutEffect(() => { callbacks.current = { onChange, onCursor, onEditFormula }; }, [onChange, onCursor, onEditFormula]);

  useLayoutEffect(() => {
    const edit = (formula: FormulaSelection) => {
      if (!editor.current?.state.readOnly) callbacks.current.onEditFormula(formula);
    };
    const math = StateField.define<DecorationSet>({
      create: state => mathDecorations(state, edit),
      update: (previous, transaction) => transaction.docChanged ? mathDecorations(transaction.state, edit) : previous,
      provide: field => [
        EditorView.decorations.from(field),
        EditorView.atomicRanges.of(view => view.state.field(field)),
      ],
    });
    const view = new EditorView({
      parent: host.current!,
      doc: initialValue,
      extensions: [
        math, EditorView.lineWrapping, history(), keymap.of([...defaultKeymap, ...historyKeymap]),
        placeholder('개념을 설명하고 예시를 적어 보세요.'),
        EditorView.contentAttributes.of({ 'aria-label': '개념 설명' }),
        access.of(editable(false)),
        EditorView.updateListener.of(update => {
          if (update.transactions.some(transaction => transaction.annotation(externalChange))) return;
          if (update.docChanged) callbacks.current.onChange(update.state.doc.toString());
          if (update.docChanged || update.selectionSet) {
            const selection = update.state.selection.main;
            callbacks.current.onCursor(selection.empty ? selection.head : null);
          }
        }),
      ],
    });
    editor.current = view;
    return () => { view.destroy(); editor.current = null; };
  }, [access, initialValue]);

  useLayoutEffect(() => {
    const view = editor.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) view.dispatch({ changes: changesFromValue(current, value), annotations: [externalChange.of(true), isolateHistory.of('full')] });
  }, [value]);

  useLayoutEffect(() => {
    editor.current?.dispatch({ effects: access.reconfigure(editable(disabled)) });
  }, [access, disabled]);

  useImperativeHandle(ref, () => ({
    selection: () => {
      const selected = editor.current?.state.selection.main;
      return selected && { start: selected.from, end: selected.to };
    },
    focusRange: (start, end) => {
      const view = editor.current;
      if (!view) return;
      const limit = view.state.doc.length;
      view.dispatch({ selection: { anchor: Math.min(start, limit), head: Math.min(end, limit) }, scrollIntoView: true });
      view.focus();
    },
  }));

  return <div className="editor-markdown description-editor">
    <span className="field-label">개념 설명</span>
    <div ref={host}/>
  </div>;
}
