"use client";

import { BLOCK_SNIPPETS, MERGE_FIELDS, type MergeFieldDef } from "./mergeFields";
import { DND_BLOCK, DND_MIME } from "./DocumentDropEditor";

type Props = {
  onInsertField?: (key: string) => void;
  onInsertBlock?: (html: string) => void;
  disabled?: boolean;
};

const groups = ["Employee", "Company", "Salary", "Document"] as const;

export function MergeFieldPicker({ onInsertField, onInsertBlock, disabled }: Props) {
  return (
    <aside className="flex h-full flex-col gap-4">
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Pick & drop fields</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Drag a chip onto the letter, or click to drop it at the cursor.
        </p>
      </div>

      {groups.map((group) => {
        const fields = MERGE_FIELDS.filter((f) => f.group === group);
        return (
          <div key={group}>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {group}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {fields.map((f) => (
                <FieldChip
                  key={f.key}
                  field={f}
                  disabled={disabled}
                  onInsert={onInsertField}
                />
              ))}
            </div>
          </div>
        );
      })}

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Ready blocks
        </p>
        <div className="flex flex-col gap-1.5">
          {BLOCK_SNIPPETS.map((b) => (
            <button
              key={b.id}
              type="button"
              draggable={!disabled}
              disabled={disabled}
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_BLOCK, b.html);
                e.dataTransfer.setData("text/plain", `mk-block:${b.id}`);
                e.dataTransfer.effectAllowed = "copy";
              }}
              onClick={() => onInsertBlock?.(b.html)}
              className="rounded-md border border-dashed border-[var(--border-subtle)] bg-white px-2.5 py-2 text-start text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-primary)] hover:bg-[var(--surface-mist)] disabled:opacity-50"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

function FieldChip({
  field,
  onInsert,
  disabled,
}: {
  field: MergeFieldDef;
  onInsert?: (key: string) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      draggable={!disabled}
      disabled={disabled}
      onDragStart={(e) => {
        e.dataTransfer.setData(DND_MIME, field.key);
        e.dataTransfer.setData("text/plain", `mk-field:${field.key}`);
        e.dataTransfer.effectAllowed = "copy";
      }}
      onClick={() => onInsert?.(field.key)}
      className="cursor-grab rounded-full border border-[var(--accent-primary)]/20 bg-[var(--accent-primary)]/[0.06] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)] active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
      title={`Drag onto document: {{${field.key}}}`}
    >
      {field.label}
    </button>
  );
}
