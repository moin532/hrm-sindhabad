"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { BRAND } from "@/config/branding";
import { API_BASE } from "@/lib/api-base";

type VerifyResult = {
  title: string;
  issuedAt?: string | null;
  companyName: string;
  companyNameAr?: string | null;
  contentHash?: string | null;
};

export default function DocumentVerifyPage() {
  const params = useParams<{ ref: string }>();
  const ref = decodeURIComponent(params.ref ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);

  useEffect(() => {
    if (!ref) {
      setError("Missing verification reference");
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`${API_BASE}/documents/verify/${encodeURIComponent(ref)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message ?? "Document not found");
        }
        return res.json() as Promise<VerifyResult>;
      })
      .then((data) => {
        setResult(data);
        setError(null);
      })
      .catch((err) => {
        setResult(null);
        setError(err instanceof Error ? err.message : "Verification failed");
      })
      .finally(() => setLoading(false));
  }, [ref]);

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center px-4 py-12"
      style={{ background: "#f2f2f2" }}
    >
      <div className="mb-8">
        <BrandLogo />
      </div>

      <div className="hr-card w-full max-w-lg p-6">
        <p className="label-caps text-[var(--text-muted)]">Document verification</p>
        <h1 className="mt-2 text-[20px] font-semibold text-[#071D27]">
          Public authenticity check
        </h1>
        <p className="mt-1 text-[13px] text-[var(--text-taupe)]">
          Reference: <span className="font-medium text-[#071D27]">{ref || "—"}</span>
        </p>

        {loading ? (
          <p className="mt-6 text-[13px] text-[var(--text-taupe)]">Checking document…</p>
        ) : null}

        {!loading && error ? (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--semantic-danger-fg)]" />
            <div>
              <p className="text-[14px] font-semibold text-[var(--semantic-danger-fg)]">Not verified</p>
              <p className="mt-1 text-[13px] text-[var(--semantic-danger-fg)]">{error}</p>
            </div>
          </div>
        ) : null}

        {!loading && result ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-[var(--semantic-success)] bg-[var(--semantic-success-bg)] p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--charcoal)]" />
              <div>
                <p className="text-[14px] font-semibold text-[var(--semantic-success-fg)]">Document verified</p>
                <p className="mt-1 text-[13px] text-[var(--charcoal)]">
                  {BRAND.platformIssuedEn}
                  {result.companyName
                    ? ` Issuing company: ${result.companyName}.`
                    : ""}
                </p>
              </div>
            </div>
            <dl className="space-y-3 text-[13px]">
              <div>
                <dt className="label-caps">Title</dt>
                <dd className="mt-1 font-medium text-[#071D27]">{result.title}</dd>
              </div>
              <div>
                <dt className="label-caps">Company</dt>
                <dd className="mt-1 text-[#071D27]">
                  {result.companyName}
                  {result.companyNameAr ? (
                    <span className="text-[var(--text-taupe)]"> · {result.companyNameAr}</span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="label-caps">Issued</dt>
                <dd className="mt-1 text-[#071D27]">
                  {result.issuedAt
                    ? new Date(result.issuedAt).toLocaleString()
                    : "—"}
                </dd>
              </div>
              {result.contentHash ? (
                <div>
                  <dt className="label-caps">Content hash</dt>
                  <dd className="mt-1 break-all font-mono text-[11px] text-[var(--text-taupe)]">
                    {result.contentHash}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        ) : null}
      </div>
    </div>
  );
}
