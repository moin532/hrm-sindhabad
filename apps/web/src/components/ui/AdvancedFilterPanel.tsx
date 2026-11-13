"use client";

type Props = {
  children: React.ReactNode;
};

export function AdvancedFilterPanel({ children }: Props) {
  return <div className="hr-card mb-4 flex flex-wrap items-end gap-3 p-3">{children}</div>;
}

export function FilterField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-w-[140px] flex-1 flex-col gap-1">
      <span className="label-caps">{label}</span>
      {children}
    </label>
  );
}

/** Shared control chrome — inputs + selects (selects also get global iOS styling). */
export const fieldClass =
  "ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] text-[#071D27] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]";

/** Prefer for native &lt;select&gt; — includes chevron spacing via `.ios-select`. */
export const selectClass = `${fieldClass} ios-select`;

