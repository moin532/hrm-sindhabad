"use client";

type Tone = "success" | "warning" | "danger" | "info" | "neutral";

const tones: Record<string, Tone> = {
  ACTIVE: "success",
  APPROVED: "success",
  ISSUED: "success",
  LOCKED: "success",
  PRESENT: "success",
  VALID: "success",
  SENT: "success",
  Configured: "success",
  Resolved: "success",
  YES: "success",
  Yes: "success",
  OPEN: "info",
  CALCULATED: "info",
  "Manual Tracking": "info",
  "In Progress": "info",
  PENDING: "warning",
  DRAFT: "warning",
  REVIEW: "warning",
  PROBATION: "warning",
  QUEUED_DEMO: "warning",
  "Not connected": "warning",
  Medium: "warning",
  LATE: "warning",
  REJECTED: "danger",
  ABSENT: "danger",
  High: "danger",
  Critical: "danger",
  CLOSED: "neutral",
  ARCHIVED: "neutral",
  Low: "neutral",
  REMOTE: "info",
  LEAVE: "warning",
};

export function StatusBadge({ status }: { status?: string | null }) {
  const safe = status && String(status).trim() ? String(status) : "UNKNOWN";
  const tone = tones[safe] ?? "neutral";
  return (
    <span className={`status-chip status-chip--${tone}`}>
      {safe.replaceAll("_", " ")}
    </span>
  );
}
