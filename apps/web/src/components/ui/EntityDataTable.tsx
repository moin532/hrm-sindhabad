"use client";

import { EmptyState } from "./EmptyState";
import { LoadingSkeleton } from "./LoadingSkeleton";

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  rowKey: (row: T) => string;
  /** Optional section title rendered inside the card, aligned with column headers */
  title?: string;
  actions?: React.ReactNode;
  /** Click anywhere on the row (except interactive controls) to open view / navigate */
  onRowClick?: (row: T) => void;
  /** Optional footer (e.g. PaginationBar) rendered under the table */
  footer?: React.ReactNode;
};

function isInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      "button, a, input, select, textarea, label, [data-no-row-click]",
    ),
  );
}

export function EntityDataTable<T>({
  columns,
  rows,
  loading,
  emptyTitle = "No records",
  emptyDescription,
  rowKey,
  title,
  actions,
  onRowClick,
  footer,
}: Props<T>) {
  if (loading) {
    return (
      <div className="hr-card">
        {title ? (
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-5">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--charcoal)]">
              {title}
            </h3>
          </div>
        ) : null}
        <LoadingSkeleton />
      </div>
    );
  }

  return (
    <div className="hr-card overflow-x-auto">
      {title || actions ? (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-5">
          {title ? (
            <h3 className="text-[15px] font-semibold leading-none tracking-[-0.01em] text-[var(--charcoal)]">
              {title}
            </h3>
          ) : (
            <span />
          )}
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <table className="w-full min-w-[640px] text-start text-[13px]">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-mist)]">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={`table-th px-6 py-3.5 text-start align-middle ${col.className ?? ""}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState title={emptyTitle} description={emptyDescription} />
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={`border-b border-[var(--border-subtle)] transition-colors hover:bg-[var(--surface-hover)] ${
                  onRowClick ? "cursor-pointer" : ""
                }`}
                onClick={
                  onRowClick
                    ? (e) => {
                        if (isInteractiveTarget(e.target)) return;
                        onRowClick(row);
                      }
                    : undefined
                }
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
                aria-label={onRowClick ? "View details" : undefined}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-6 py-4 text-start align-middle text-[var(--charcoal)] ${col.className ?? ""}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {footer}
    </div>
  );
}
