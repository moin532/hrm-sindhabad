export function WorkforceBadge({ type }: { type?: string | null }) {
  const isSaudi = type === "SAUDI";
  return (
    <span
      className={`status-chip ${isSaudi ? "status-chip--success" : "status-chip--neutral"}`}
    >
      {isSaudi ? "Saudi" : "Expat"}
    </span>
  );
}
