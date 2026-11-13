"use client";

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="px-8 py-16 text-center">
      <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#071D27]">
        {title}
      </p>
      {description ? (
        <p className="mx-auto mt-2.5 max-w-md text-[13px] leading-relaxed text-[var(--text-muted)]">
          {description}
        </p>
      ) : null}
    </div>
  );
}
