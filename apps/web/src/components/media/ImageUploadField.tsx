"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Replace, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  apiFetchBlobUrl,
  apiUpload,
  type MediaUploadResult,
} from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

const MAX_CLIENT_BYTES = 10 * 1024 * 1024;

export type ImageUploadPurpose =
  | "AVATAR"
  | "LOGO"
  | "LETTERHEAD"
  | "SIGNATURE"
  | "STAMP"
  | "ROLE_IMAGE"
  | "OTHER";

export type ImageUploadOwnerType =
  | "EMPLOYEE"
  | "COMPANY"
  | "ROLE"
  | "BRAND"
  | "SIGNATURE"
  | "STAMP"
  | "GENERAL";

type Props = {
  purpose: ImageUploadPurpose;
  ownerType: ImageUploadOwnerType;
  ownerId?: string | null;
  value?: string | null;
  onChange: (url: string) => void;
  label?: string;
  accept?: string;
  className?: string;
};

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function isMediaApiUrl(url: string) {
  return /\/api\/media\/[^/]+\/file/.test(url);
}

export function ImageUploadField({
  purpose,
  ownerType,
  ownerId,
  value,
  onChange,
  label = "Image",
  accept = "image/jpeg,image/png,image/webp,image/*",
  className,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const { accessToken, activeCompany } = useAuthStore();
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    originalName: string;
    rawSize?: number;
    optimizedSize?: number;
  } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const blobRef = useRef<string | null>(null);

  const revokeBlob = useCallback(() => {
    if (blobRef.current) {
      URL.revokeObjectURL(blobRef.current);
      blobRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    revokeBlob();
    setPreview(null);

    if (!value) return;

    if (!isMediaApiUrl(value)) {
      setPreview(value);
      return;
    }

    if (!accessToken || !activeCompany?.id) return;

    apiFetchBlobUrl(value, accessToken, activeCompany.id)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        blobRef.current = url;
        setPreview(url);
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      });

    return () => {
      cancelled = true;
      revokeBlob();
    };
  }, [value, accessToken, activeCompany?.id, revokeBlob]);

  async function uploadFile(file: File) {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPEG, PNG, or WebP).");
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setError("Image must be 10MB or smaller before upload.");
      return;
    }
    if (!accessToken || !activeCompany?.id) {
      setError("Sign in and select a company to upload.");
      return;
    }

    const localUrl = URL.createObjectURL(file);
    revokeBlob();
    blobRef.current = localUrl;
    setPreview(localUrl);
    setMeta({ originalName: file.name, rawSize: file.size });
    setProgress(0);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("purpose", purpose);
    fd.append("ownerType", ownerType);
    if (ownerId) fd.append("ownerId", ownerId);

    const qs = new URLSearchParams({ purpose, ownerType });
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
        optimizedSize: result.byteSize,
      });
      onChange(result.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setPreview(null);
      revokeBlob();
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onPick(files: FileList | null) {
    const file = files?.[0];
    if (file) void uploadFile(file);
  }

  const squarePreview = purpose === "AVATAR";

  return (
    <div className={className}>
      <p className="mb-2 text-[12px] text-[var(--text-taupe)]">{label}</p>
      <div
        className={`flex flex-col gap-3 rounded-xl border border-dashed p-3 transition-colors sm:flex-row sm:items-start ${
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
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#071D27]/10 bg-white ${
            squarePreview
              ? "h-24 w-24 rounded-full"
              : "h-24 w-24 rounded-2xl"
          }`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt=""
              className={
                squarePreview
                  ? "h-full w-full object-cover"
                  : "h-full w-full object-contain"
              }
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-[#071D27]/35" />
          )}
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
              <ImagePlus className="h-3.5 w-3.5" />
              {value ? "Replace" : "Choose image"}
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
          <p className="text-[11px] text-[var(--text-muted)]">
            Drag & drop, or click to select. JPEG / PNG / WebP · max 10MB.
            {squarePreview ? " Preview uses square cover crop." : null}
          </p>
          {meta ? (
            <p className="text-[11px] text-[var(--text-taupe)]">
              {meta.originalName}
              {meta.rawSize != null ? ` · ${formatBytes(meta.rawSize)}` : ""}
              {meta.optimizedSize != null
                ? ` → optimized ${formatBytes(meta.optimizedSize)}`
                : ""}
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
        title="Remove image?"
        message="This clears the image from the form. The uploaded file can be cleaned up later."
        confirmLabel="Remove"
        danger
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          setMeta(null);
          setError(null);
          revokeBlob();
          setPreview(null);
          onChange("");
        }}
      />
    </div>
  );
}
