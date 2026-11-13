"use client";

type Props = {
  status: string;
  busy?: boolean;
  canSendEmail?: boolean;
  onSave: () => void;
  onTransition: (status: string) => void;
  onSendEmail?: () => void;
};

export function StudioToolbar({
  status,
  busy,
  canSendEmail,
  onSave,
  onTransition,
  onSendEmail,
}: Props) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={onSave}
        className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
      >
        Save draft
      </button>
      {onSendEmail ? (
        <button
          type="button"
          className="h-10 rounded-[0.9rem] bg-[#1a73e8] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white disabled:opacity-50"
          disabled={busy || !canSendEmail}
          title={
            canSendEmail
              ? "Email this letter to the selected employee"
              : "Select an employee first"
          }
          onClick={onSendEmail}
        >
          Send to employee
        </button>
      ) : null}
      {status === "DRAFT" ? (
        <button
          type="button"
          className="dash-chip"
          disabled={busy}
          onClick={() => onTransition("IN_REVIEW")}
        >
          Send to review
        </button>
      ) : null}
      {status === "IN_REVIEW" ? (
        <button
          type="button"
          className="dash-chip"
          disabled={busy}
          onClick={() => onTransition("APPROVED")}
        >
          Approve
        </button>
      ) : null}
      {status === "APPROVED" ? (
        <button
          type="button"
          className="dash-chip"
          disabled={busy}
          onClick={() => onTransition("AWAITING_SIGNATURE")}
        >
          Awaiting signature
        </button>
      ) : null}
      {status === "AWAITING_SIGNATURE" ? (
        <button
          type="button"
          className="dash-chip"
          disabled={busy}
          onClick={() => onTransition("SIGNED")}
        >
          Mark signed
        </button>
      ) : null}
      {status === "APPROVED" ||
      status === "AWAITING_SIGNATURE" ||
      status === "SIGNED" ? (
        <button
          type="button"
          className="dash-chip"
          disabled={busy}
          onClick={() => onTransition("ISSUED")}
        >
          Issue PDF
        </button>
      ) : null}
    </div>
  );
}
