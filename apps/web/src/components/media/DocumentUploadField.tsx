"use client";

import { useId, useRef, useState } from "react";
import { FileUp, Replace, Trash2, FileText } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { apiUpload, type MediaUploadResult } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

const MAX_CLIENT_BYTES = 8 * 1024 * 1024;

type Props = {
  label: string;
  value?: string | null;
  fileName?: string | null;
  onChange: (url: string, meta?: { originalName: string; mimeType?: string }) => void;
  ownerId?: string | null;
  accept?: string;
  hint?: string;
  className?: string;
};

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentUploadField({
  label,
  value,
  fileName,
  onChange,
  ownerId,
  accept = "application/pdf,image/jpeg,image/png,image/webp,.pdf,.doc,.docx,image/*",
  hint = "PDF, Word, or image · max 8MB",
  className,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const { accessToken, activeCompany } = useAuthStore();
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    originalName: string;
    rawSize?: number;
  } | null>(fileName ? { originalName: fileName } : null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function uploadFile(file: File) {
    setError(null);
    const okType =
      file.type.startsWith("image/") ||
      file.type === "application/pdf" ||
      file.type.includes("word") ||
      /\.(pdf|docx?|jpe?g|png|webp)$/i.test(file.name);
    if (!okType) {
      setError("Please choose a PDF, Word, or image file.");
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setError("File must be 8MB or smaller.");
      return;
    }
    if (!accessToken || !activeCompany?.id) {
      setError("Sign in and select a company to upload.");
      return;
    }

    setMeta({ originalName: file.name, rawSize: file.size });
    setProgress(0);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("purpose", "DOCUMENT");
    fd.append("ownerType", "EMPLOYEE");
    if (ownerId) fd.append("ownerId", ownerId);

    const qs = new URLSearchParams({
      purpose: "DOCUMENT",
      ownerType: "EMPLOYEE",
    });
    if (ownerId) qs.set("ownerId", ownerId);

    try {
      const result = await apiUpload<MediaUploadResult>(
        `/media/upload?${qs.toString()}`,
        accessToken,
        fd,
        activeCompany.id,
        setProgress,
      );
      setMeta({
        originalName: result.originalName || file.name,
        rawSize: file.size,
      });
      onChange(result.url, {
        originalName: result.originalName || file.name,
        mimeType: result.mimeType,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setMeta(null);
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onPick(files: FileList | null) {
    const file = files?.[0];
    if (file) void uploadFile(file);
  }

  return (
    <div className={className}>
      <p className="mb-2 text-[12px] font-medium text-[var(--text-taupe)]">{label}</p>
      <div
        className={`flex flex-col gap-3 rounded-xl border border-dashed p-3 transition-colors sm:flex-row sm:items-center ${
          dragging
            ? "border-[var(--semantic-success)] bg-[var(--semantic-success)]/6"
            : "border-[#071D27]/15 bg-[#F4F7F6]/60"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onPick(e.dataTransfer.files);
        }}
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#071D27]/10 bg-white">
          <FileText className="h-6 w-6 text-[#071D27]/4" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => onPick(e.target.files)}
          />
          <div className="flex flex-wrap gap-2">
            <label
              htmlFor={inputId}
              className="dash-chip inline-flex cursor-pointer items-center gap-1"
            >
              <FileUp className="h-3.5 w-3.5" />
              {value ? "Replace file" : "Upload file"}
            </label>
            {value ? (
              <>
                <button
                  type="button"
                  className="dash-chip inline-flex items-center gap-1"
                  onClick={() => inputRef.current?.click()}
                >
                  <Replace className="h-3.5 w-3.5" /> Replace
                </button>
                <button
                  type="button"
                  className="dash-chip inline-flex items-center gap-1 text-[var(--semantic-danger-fg)]"
                  onClick={() => setConfirmRemove(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </>
            ) : null}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>
          {meta || value ? (
            <p className="truncate text-[11px] text-[var(--text-taupe)]">
              {meta?.originalName || (value ? "File uploaded" : "")}
              {meta?.rawSize != null ? ` · ${formatBytes(meta.rawSize)}` : ""}
              {value ? " · ready" : ""}
            </p>
          ) : null}
          {progress != null ? (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#071D27]/10">
              <div
                className="h-full rounded-full bg-[var(--semantic-success)] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          ) : null}
          {error ? <p className="text-[12px] text-[var(--semantic-danger-fg)]">{error}</p> : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="Remove file?"
        message="This clears the file from the form."
        confirmLabel="Remove"
        danger
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          setMeta(null);
          setError(null);
          onChange("");
        }}
      />
    </div>
  );
}
