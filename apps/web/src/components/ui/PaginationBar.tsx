"use client";

type Props = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  locale?: "en" | "ar";
  /** Optional class on the outer bar */
  className?: string;
};

export function PaginationBar({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  locale = "en",
  className = "",
}: Props) {
  const ar = locale === "ar";
  const totalPages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(total, safePage * pageSize);

  if (total === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-mist)] px-4 py-3 text-[12px] text-[var(--text-taupe)] ${className}`}
      dir={ar ? "rtl" : "ltr"}
    >
      <p className="font-medium text-[var(--charcoal)]">
        {ar
          ? `عرض ${from}–${to} من ${total}`
          : `Showing ${from}–${to} of ${total}`}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {onPageSizeChange ? (
          <label className="flex items-center gap-2">
            <span>{ar ? "لكل صفحة" : "Per page"}</span>
            <select
              className="ios-select h-9 min-w-[4.5rem]"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="flex items-center gap-1">
          <button
            type="button"
            className="dash-chip h-9 px-3 disabled:opacity-40"
            disabled={safePage <= 1}
            onClick={() => onPageChange(1)}
            aria-label={ar ? "الأولى" : "First"}
          >
            «
          </button>
          <button
            type="button"
            className="dash-chip h-9 px-3 disabled:opacity-40"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label={ar ? "السابق" : "Previous"}
          >
            ‹
          </button>
          <span className="min-w-[5.5rem] text-center font-semibold text-[var(--charcoal)]">
            {ar ? `${safePage} / ${totalPages}` : `${safePage} / ${totalPages}`}
          </span>
          <button
            type="button"
            className="dash-chip h-9 px-3 disabled:opacity-40"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label={ar ? "التالي" : "Next"}
          >
            ›
          </button>
          <button
            type="button"
            className="dash-chip h-9 px-3 disabled:opacity-40"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            aria-label={ar ? "الأخيرة" : "Last"}
          >
            »
          </button>
        </div>
      </div>
    </div>
  );
}

export function paginateSlice<T>(rows: T[], page: number, pageSize: number) {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    page: safePage,
    pageSize,
    total,
    totalPages,
    items: rows.slice(start, start + pageSize),
  };
}
