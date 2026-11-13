# FILE_STORAGE_AUDIT — local disk media / knowledge / documents / training

**Date:** 2026-10-16  
**Method:** Source inspection of `MediaService`, `CatalogService`, `TrainingService`.  
**S3 / private object storage:** **BLOCKED** (Phase 8) — no upload implementation to S3/R2/GCS.

---

## Storage map (on-disk)

| Domain | Directory (API `process.cwd()`) | Write path | Serve path | Auth |
|--------|----------------------------------|------------|------------|------|
| Media images | `storage/media/{companyId}/{uuid}.{ext}` | `MediaService.upload` | `GET /api/media/:id/file` | JWT + company |
| Knowledge PDFs | `storage/knowledge/` (`{id}.pdf` or legacy name) | knowledge create with `pdfBase64` | `GET /api/knowledge/:id/file` + legacy `GET /api/storage/knowledge/:fileName` | JWT + `knowledge.read` |
| Document Studio PDFs | `storage/documents/{id}.pdf` (+ `.html`) | `writeDocumentPdf` on Issue | `GET /api/documents/:id/pdf` | JWT + `documents.read` |
| Training course PDFs | `storage/training/{timestamp}-{safeName}` | `TrainingService.maybeSavePdf` | `GET /api/learn/files/:fileName` | Learner JWT or staff JWT (**SEC-L1 Fixed**) |

**Evidence files:**

- `apps/api/src/platform/media/media.service.ts` — `mediaRoot()` → `storage/media`
- `apps/api/src/platform/catalog/catalog.service.ts` — `knowledgeStorageDir()`, `documentsStorageDir()`, `writeDocumentPdf`
- `apps/api/src/platform/training/training.service.ts` — `storageDir()` → `storage/training`

---

## Client upload patterns

| UI | Mechanism | Target API |
|----|-----------|------------|
| Company logo / brand images / employee photo / role image | Multipart via `ImageUploadField` → `apiUpload` | `POST /api/media/upload` |
| Knowledge PDF | `FileReader.readAsDataURL` → JSON `pdfBase64` | `POST/PATCH /knowledge` |
| Training module PDF | Same base64 | training program create/update |
| Recruitment AI screen | File picker (resume) | recruitment screen endpoint |
| Campaign attachments | Still **URL paste** (`fileUrl`) | campaign create |
| Employee experience letters / misc docs (new employee) | Still **URL paste** in places | employee create |

See also `IMAGE_UPLOAD_AUDIT.md` (Phase 4) and `ALL_ROUTES.md` URL-paste inventory (partially superseded for logos/photos).

---

## S3 / cloud object storage

| Check | Status |
|-------|--------|
| `S3_BUCKET` used for uploads | **No** — settings integration status only reports `process.env.S3_BUCKET ? 'Configured' : 'Local / not connected'` in `catalog.service.ts` (~line 1802) |
| Media write to S3 | **BLOCKED** |
| Knowledge / documents / training write to S3 | **BLOCKED** |
| Multi-instance / HA file share | **BLOCKED** — local disk only |
| Signed URL CDN | **Not implemented** |

**Conclusion:** Suitable for single-node demo only. Production multi-node requires Phase 8 object storage.

---

## Security controls (storage-related)

| Control | Evidence | Status |
|---------|----------|--------|
| Media magic-byte validation | `MediaService.detectMagic` | Code present; live cases **NV** |
| Media path uses UUID not original name | `media.service.ts` | Source OK |
| Training path sanitization | `resolveFilePath` strips unsafe chars | Traversal → 404 (SECURITY_AUDIT) |
| Knowledge basename / reject `..` | `resolveKnowledgeStorageFile` | Source OK |
| Learn files unauthenticated | SEC-L1 | **Fixed** (code); checklist partial in `BUG_FIX_REGISTER.md` |
| 25mb JSON for base64 PDFs | `main.ts` / SECURITY_AUDIT U1 | Open P3 |

---

## Test matrix

| # | Case | Result |
|---|------|--------|
| 1 | Upload media JPEG avatar end-to-end | **NV** |
| 2 | Cross-company GET media file | **NV** |
| 3 | Knowledge PDF create + download | **NV** |
| 4 | Issue studio doc → PDF open via `apiOpenAuthenticatedFile` | **NV** |
| 5 | Training PDF with learn `?token=` | **NV** |
| 6 | Unauth learn file → 401 | **Pass** (recorded in `BUTTON_TEST_MATRIX.md` / SEC-L1) |
| 7 | Path traversal on training file | **Pass** (SECURITY_AUDIT live `../.env` → 404) |
| 8 | S3 upload failover | **BLOCKED** |

---

## Gaps to track

1. Authenticated `<img>` for list tiles still may break for `/api/media/.../file` (`IMAGE_UPLOAD_AUDIT.md`).  
2. Studio letterhead uses stored URLs; auth-aware fetch may be required for media URLs.  
3. No soft-delete / orphan media cleanup on replace.  
4. Phase 8: migrate all four roots to private bucket + signed GET.
