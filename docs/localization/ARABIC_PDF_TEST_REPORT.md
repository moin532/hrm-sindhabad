# ELECTI — Arabic PDF Test Report

**Date:** 2026-10-16  
**Execution status:** **NOT RUN**  
**Result status:** **NOT VERIFIED**

---

## Scope (planned, not executed)

| Test ID | Scenario | Expected | Actual |
|---------|----------|----------|--------|
| PDF-AR-01 | Issue letter with Arabic body from Document Studio | Glyphs shaped, RTL paragraphs, embedded Arabic font | **NOT RUN** |
| PDF-AR-02 | Mixed EN/AR merge fields (employee AR name + EN salary labels) | Correct bidi; no mojibake | **NOT RUN** |
| PDF-AR-03 | Company letterhead AR (`ماستر كي` / `سندباد`) | Seed names preserved; no invented transliteration | **NOT RUN** |
| PDF-AR-04 | Platform verification footer | **ELECTI** Latin attribution correct | **NOT RUN** |
| PDF-AR-05 | Download via `/api/documents/:id/pdf` | File opens; text selectable / printable | **NOT RUN** |
| PDF-AR-06 | Training course PDF upload (learner) | Separate path — binary upload, not Studio issuer | **NOT RUN** / **N/A** to Studio shaping |

---

## Known implementation risk (pre-test)

Source: `apps/api/src/platform/catalog/catalog.service.ts` (`writeDocumentPdf`)

- Helvetica Type1 + latin1 PDF construction
- HTML companion uses Western serif stack only

Until tests run against a shaping-capable renderer, do **not** mark Pass.

---

## How to run (when ready)

1. Seed DB (`apps/api/prisma/seed.ts`) — companies **ماستر كي** / **سندباد**
2. Login → locale AR → Document Studio → Arabic template body
3. Issue PDF → open downloaded file + HTML companion
4. Record screenshots + Acrobat/Chrome print samples in this report
5. Re-classify each Test ID: Pass / Fail

**Playwright:** no PDF visual suite today. Existing AR E2E (`apps/web/tests/e2e/arabic-rtl.spec.ts`) does **not** cover PDF.

---

## Sign-off

| Role | Status |
|------|--------|
| Engineering PDF suite | **NOT RUN** |
| Linguistic review of PDF output | **NOT VERIFIED** |
| Legal review | **NOT VERIFIED** / required for HR letters |

**Master input:** Arabic PDF = **NOT RUN** / **NOT VERIFIED** — blocks Production Ready.
