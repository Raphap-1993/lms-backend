"use client";

import DOMPurify from "dompurify";
import { useEffect, useRef } from "react";

type RichTextComposerProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  helperText?: string;
};

type ToolbarAction = {
  label: string;
  command: string;
  value?: string;
};

const ALLOWED_TAGS = ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h2", "h3", "blockquote", "a"];
const ALLOWED_ATTR = ["href", "target", "rel"];

const ACTIONS: ToolbarAction[] = [
  { label: "B", command: "bold" },
  { label: "I", command: "italic" },
  { label: "U", command: "underline" },
  { label: "H2", command: "formatBlock", value: "h2" },
  { label: "List", command: "insertUnorderedList" },
  { label: "1.", command: "insertOrderedList" },
  { label: "Quote", command: "formatBlock", value: "blockquote" },
  { label: "Clear", command: "removeFormat" }
];

export function RichTextComposer({
  value,
  onChange,
  disabled = false,
  helperText = "Rich text editor. Use Advanced JSON only for complex manual edits."
}: RichTextComposerProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    if (editor.innerHTML !== value) {
      editor.innerHTML = value;
    }
  }, [value]);

  function sanitizeHtml(raw: string): string {
    return DOMPurify.sanitize(raw, {
      ALLOWED_TAGS,
      ALLOWED_ATTR
    });
  }

  function emitEditorHtml() {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    const sanitized = sanitizeHtml(editor.innerHTML);
    if (editor.innerHTML !== sanitized) {
      editor.innerHTML = sanitized;
    }
    onChange(sanitized);
  }

  function executeCommand(action: ToolbarAction) {
    if (disabled) {
      return;
    }
    if (!document.execCommand) {
      return;
    }
    document.execCommand(action.command, false, action.value ?? "");
    emitEditorHtml();
  }

  return (
    <div className="space-y-2 rounded-xl border border-surface-200 bg-white p-3">
      <div className="flex flex-wrap gap-1">
        {ACTIONS.map((action) => (
          <button
            key={`${action.command}:${action.label}`}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => executeCommand(action)}
            disabled={disabled}
            className="rounded-md border border-surface-200 px-2.5 py-1 text-xs font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {action.label}
          </button>
        ))}
      </div>

      <div
        ref={editorRef}
        contentEditable={!disabled}
        suppressContentEditableWarning
        onInput={emitEditorHtml}
        className="min-h-28 rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-brand-300"
      />
      <p className="text-xs text-ink-500">{helperText}</p>
    </div>
  );
}
