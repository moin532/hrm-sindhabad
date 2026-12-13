"use client";

import { apiOpenAuthenticatedFile } from "@/lib/api";
import { FIELD_LABELS, serviceFieldLabel } from "@/lib/service-field-labels";

const LABELS: Record<string, { en: string; ar: string }> = {
  visaType: { en: "Visa Type", ar: "نوع التأشيرة" },
  days: { en: "Days", ar: "عدد الأيام" },
  purpose: { en: "Purpose", ar: "الغرض" },
  attachment: { en: "Attachment", ar: "المرفق" },
  image: { en: "Image", ar: "الصورة" },
  reason: { en: "Reason", ar: "السبب" },
  leaveType: { en: "Leave type", ar: "نوع الإجازة" },
  amount: { en: "Amount", ar: "المبلغ" },
  currency: { en: "Currency", ar: "العملة" },
  bankName: { en: "Bank name", ar: "اسم البنك" },
  iban: { en: "IBAN", ar: "الآيبان" },
  subject: { en: "Subject", ar: "الموضوع" },
  custodyAction: { en: "Custody action", ar: "إجراء العهدة" },
  assetId: { en: "Asset", ar: "الأصل" },
};

const VALUE_LABELS: Record<string, { en: string; ar: string }> = {
  SINGLE: { en: "Single", ar: "مفردة" },
  MULTIPLE: { en: "Multiple", ar: "متعددة" },
  ANNUAL: { en: "Annual Leave", ar: "إجازة سنوية" },
  SICK: { en: "Sick Leave", ar: "إجازة مرضية" },
  ADMINISTRATIVE: { en: "Administrative Leave", ar: "إجازة إدارية" },
  UNPAID: { en: "Unpaid Leave", ar: "إجازة بدون راتب" },
  EID_FITR: { en: "Eid Al-Fitr", ar: "عيد الفطر" },
  EID_ADHA: { en: "Eid Al-Adha", ar: "عيد الأضحى" },
  ASSIGN: { en: "Assign", ar: "تسليم" },
  RETURN: { en: "Return", ar: "إرجاع" },
  TRANSFER: { en: "Transfer", ar: "نقل" },
};

type Attachment = {
  id: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt?: string;
};

export type PayloadSchemaField = {
  key: string;
  labelEn?: string;
  labelAr?: string;
};

type Props = {
  /** Form fields of the request type (carries admin label overrides). */
  schemaFields?: PayloadSchemaField[];
  payload?: Record<string, unknown> | null;
  attachments?: Attachment[];
  requestId: string;
  accessToken?: string | null;
  companyId?: string | null;
  ar?: boolean;
};

function labelFor(key: string, ar: boolean, schemaFields?: PayloadSchemaField[]) {
  const field = schemaFields?.find((f) => f.key === key);
  if (field && (field.labelEn || field.labelAr)) return serviceFieldLabel(field, ar);
  const hit = LABELS[key] ?? FIELD_LABELS[key];
  if (!hit) return field?.labelEn || key;
  return ar ? hit.ar : hit.en;
}

function valueFor(raw: unknown, ar: boolean) {
  const s = String(raw ?? "");
  const hit = VALUE_LABELS[s];
  if (hit) return ar ? hit.ar : hit.en;
  return s || "—";
}

function kindFromName(fileName: string): "image" | "attachment" | "other" {
  if (fileName.startsWith("[image]_")) return "image";
  if (fileName.startsWith("[attachment]_")) return "attachment";
  if (/\.(png|jpe?g|gif|webp|bmp)$/i.test(fileName)) return "image";
  return "other";
}

function displayName(fileName: string) {
  return fileName.replace(/^\[(image|attachment)\]_/, "");
}

export function RequestPayloadView({
  schemaFields,
  payload,
  attachments = [],
  requestId,
  accessToken,
  companyId,
  ar = false,
}: Props) {
  const entries = Object.entries(payload ?? {}).filter(
    ([k, v]) =>
      v !== undefined &&
      v !== null &&
      v !== "" &&
      k !== "attachment" &&
      k !== "image",
  );

  const images = attachments.filter((a) => kindFromName(a.fileName) === "image");
  const files = attachments.filter((a) => kindFromName(a.fileName) !== "image");

  async function openFile(attachmentId: string) {
    if (!accessToken || !companyId) return;
    await apiOpenAuthenticatedFile(
      `/services/requests/${requestId}/attachments/${attachmentId}/file`,
      accessToken,
      companyId,
    );
  }

  return (
    <div className="space-y-4">
      {entries.length > 0 ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          {entries.map(([key, value]) => (
            <div key={key} className="rounded-[0.75rem] border border-[#071D27]/08 bg-[#f8f8fa] p-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {labelFor(key, ar, schemaFields)}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-[13px] text-[#071D27]">
                {valueFor(value, ar)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-[var(--text-taupe)]">
          {ar ? "لا توجد حقول إضافية" : "No additional fields"}
        </p>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">{ar ? "المرفقات" : "Attachments"}</h3>
        {files.length === 0 ? (
          <p className="text-sm text-[var(--text-taupe)]">{ar ? "لا مرفقات" : "No attachments"}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {files.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="text-[var(--brand-primary)] underline"
                  onClick={() => void openFile(a.id)}
                >
                  {displayName(a.fileName)}
                </button>
                {a.sizeBytes ? (
                  <span className="ms-2 text-[11px] text-[var(--text-muted)]">
                    {Math.round(a.sizeBytes / 1024)} KB
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {images.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">{ar ? "الصور" : "Images"}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {images.map((a) => (
              <button
                key={a.id}
                type="button"
                className="overflow-hidden rounded-[0.9rem] border border-[#071D27]/08 bg-[#C9CED3] text-start"
                onClick={() => void openFile(a.id)}
              >
                <div className="flex min-h-[120px] items-center justify-center p-3 text-[12px] text-[var(--text-taupe)]">
                  {displayName(a.fileName)}
                  <span className="ms-2 underline">
                    {ar ? "فتح" : "Open"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
