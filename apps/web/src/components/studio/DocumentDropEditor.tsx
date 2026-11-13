"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  applyMergeValuesToHtml,
  chipHtml,
  fieldLabel,
  hydrateTokensToChips,
  serializeEditorHtml,
  type MergeValues,
} from "./mergeFields";

export type DocumentDropEditorHandle = {
  insertField: (key: string) => void;
  insertHtml: (html: string) => void;
};

type Props = {
  valueHtml: string;
  mergeValues?: MergeValues;
  onChangeHtml: (html: string) => void;
  placeholder?: string;
  readOnly?: boolean;
};

export const DND_MIME = "application/x-mk-merge-field";
export const DND_BLOCK = "application/x-mk-block-html";

export const DocumentDropEditor = forwardRef<DocumentDropEditorHandle, Props>(
  function DocumentDropEditor(
    {
      valueHtml,
      mergeValues,
      onChangeHtml,
      placeholder = "Drop fields here, or type the letter…",
      readOnly,
    },
    ref,
  ) {
    const elRef = useRef<HTMLDivElement>(null);
    const skipNextHydrate = useRef(false);
    const mergeRef = useRef(mergeValues);
    mergeRef.current = mergeValues;

    useEffect(() => {
      const el = elRef.current;
      if (!el) return;
      if (skipNextHydrate.current) {
        skipNextHydrate.current = false;
        return;
      }
      const next = valueHtml?.trim()
        ? valueHtml.includes("data-merge-field")
          ? applyMergeValuesToHtml(valueHtml, mergeValues ?? {})
          : hydrateTokensToChips(valueHtml, mergeValues)
        : "";
      if (el.innerHTML !== next) {
        el.innerHTML = next || "";
      }
    }, [valueHtml, mergeValues]);

    useEffect(() => {
      const el = elRef.current;
      if (!el || !mergeValues) return;
      let changed = false;
      el.querySelectorAll("[data-merge-field]").forEach((node) => {
        const key = node.getAttribute("data-merge-field") ?? "";
        const val = mergeValues[key];
        const nextText = val && val.length ? val : fieldLabel(key);
        if (node.textContent !== nextText) {
          node.textContent = nextText;
          changed = true;
        }
        node.classList.toggle("merge-chip--filled", Boolean(val && val.length));
      });
      if (changed) emit(el);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mergeValues]);

    function emit(el: HTMLElement) {
      skipNextHydrate.current = true;
      onChangeHtml(serializeEditorHtml(el));
    }

    function insertAtCaret(html: string) {
      const el = elRef.current;
      if (!el || readOnly) return;
      el.focus();
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
        el.insertAdjacentHTML("beforeend", html);
        emit(el);
        return;
      }
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const temp = document.createElement("div");
      temp.innerHTML = html;
      const frag = document.createDocumentFragment();
      let last: ChildNode | null = null;
      while (temp.firstChild) {
        last = temp.firstChild;
        frag.appendChild(temp.firstChild);
      }
      range.insertNode(frag);
      if (last) {
        range.setStartAfter(last);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      emit(el);
    }

    function insertField(key: string) {
      const values = mergeRef.current;
      const display =
        values?.[key] && values[key].length ? values[key] : fieldLabel(key);
      const filled = Boolean(values?.[key]);
      insertAtCaret(chipHtml(key, display, filled) + "\u00A0");
    }

    useImperativeHandle(ref, () => ({
      insertField,
      insertHtml: (html: string) => insertAtCaret(html),
    }));

    function placeCaretFromPoint(x: number, y: number) {
      const el = elRef.current;
      if (!el) return;
      el.focus();
      const anyDoc = document as Document & {
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
        caretPositionFromPoint?: (
          x: number,
          y: number,
        ) => { offsetNode: Node; offset: number } | null;
      };
      let range: Range | null = null;
      if (anyDoc.caretRangeFromPoint) {
        range = anyDoc.caretRangeFromPoint(x, y);
      } else if (anyDoc.caretPositionFromPoint) {
        const pos = anyDoc.caretPositionFromPoint(x, y);
        if (pos) {
          range = document.createRange();
          range.setStart(pos.offsetNode, pos.offset);
          range.collapse(true);
        }
      }
      if (range && el.contains(range.startContainer)) {
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }

    function onDrop(e: React.DragEvent) {
      e.preventDefault();
      elRef.current?.classList.remove("drop-active");
      if (readOnly) return;
      const plain = e.dataTransfer.getData("text/plain");
      const field =
        e.dataTransfer.getData(DND_MIME) ||
        (plain.startsWith("mk-field:") ? plain.slice("mk-field:".length) : "");
      const block = e.dataTransfer.getData(DND_BLOCK);
      if (field) {
        placeCaretFromPoint(e.clientX, e.clientY);
        insertField(field);
        return;
      }
      if (block) {
        placeCaretFromPoint(e.clientX, e.clientY);
        insertAtCaret(block);
      }
    }

    return (
      <div
        className="relative min-h-[420px] rounded-b-lg border border-t-0 border-[var(--border-subtle)] bg-white"
        onDragOver={(e) => {
          if (
            !readOnly &&
            (e.dataTransfer.types.includes(DND_MIME) ||
              e.dataTransfer.types.includes(DND_BLOCK))
          ) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            elRef.current?.classList.add("drop-active");
          }
        }}
        onDragLeave={() => elRef.current?.classList.remove("drop-active")}
        onDrop={onDrop}
      >
        {!valueHtml?.trim() && (
          <p className="pointer-events-none absolute start-8 top-8 text-sm text-[var(--text-muted)]">
            {placeholder}
          </p>
        )}
        <div
          ref={elRef}
          className="document-drop-editor min-h-[420px] px-8 py-8 text-[15px] leading-7 text-[var(--text-primary)] outline-none"
          contentEditable={!readOnly}
          suppressContentEditableWarning
          spellCheck
          onInput={() => {
            if (elRef.current) emit(elRef.current);
          }}
          onPaste={(e) => {
            if (readOnly) return;
            e.preventDefault();
            const text = e.clipboardData.getData("text/plain");
            document.execCommand("insertText", false, text);
          }}
        />
      </div>
    );
  },
);
