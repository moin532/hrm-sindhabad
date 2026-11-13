# Phase 4 — Image Upload Audit (HR360 / Electi HR)

**Date:** 2026-10-16  
**Scope:** Replace URL-paste image fields with authenticated multipart upload + sharp processing  
**Status:** Implemented (local disk storage)

---

## What was fixed

| Area | Before | After |
|------|--------|-------|
| Company logo | Free-text `logoUrl` paste | `ImageUploadField` → `POST /api/media/upload` (purpose `LOGO`) |
| Brand assets (LOGO / LETTERHEAD / STAMP / SIGNATURE) | Required file URL | Secure upload; non-image docs still use URL |
| Employee photo (new) | Photo URL input | Avatar upload (`AVATAR`, 512×512 JPEG) |
| Employee photo (detail edit) | Display-only | Editable via upload when editing |
| Role image (new / edit) | Image URL input | `ROLE_IMAGE` upload |
| Storage path | N/A (external URLs) | `storage/media/{companyId}/{uuid}.{ext}` — original filename never used as path |
| Validation | None | Magic bytes (JPEG/PNG/WebP), max 8MB server / 10MB client |
| Serving | Public URL | `GET /api/media/:id/file` with JWT + company membership |
| Delete | N/A | `DELETE /api/media/:id` hard-deletes DB row + file |

### Backend module

- `apps/api/src/platform/media/` — `MediaModule` / `MediaController` / `MediaService`
- Prisma model `MediaAsset` (+ `Company.mediaAssets`)
- Dependencies: `sharp`, `@types/multer`

### Frontend

- `apps/web/src/components/media/ImageUploadField.tsx`
- `apiUpload` + `apiFetchBlobUrl` in `apps/web/src/lib/api.ts` (auth + `X-Company-Id`, upload progress)

---

## Remaining gaps / Phase 8

| Gap | Severity | Notes |
|-----|----------|-------|
| **Private object storage (S3 / R2 / GCS)** | **BLOCKED — Phase 8** | Files still live on local disk under `storage/media/`. Not suitable for multi-instance or production HA. |
| Directory / list `<img src={logoUrl\|photoUrl}>` | Medium | Authenticated `/api/media/.../file` URLs need blob fetch (or a signed URL). Upload field + employee detail handle this; companies/employees list tiles may still break for media URLs until a shared `AuthenticatedImage` is used. |
| Soft-delete / orphan cleanup | Low | Delete is hard; replacing an image does not auto-delete the previous `MediaAsset`. |
| Document studio letterhead/logo | Low | Still reads stored URLs; works once upload URLs are saved, but rendering may need auth-aware fetch. |
| Employee attachments / knowledge PDFs | Out of scope | Still URL or separate knowledge storage — not part of Phase 4 image pipeline. |

---

## Test cases

| # | Case | Expected | Result |
|---|------|----------|--------|
| 1 | `POST /api/media/upload` without auth | 401 | **Pass** (live 2026-10-16 → 401) |
| 2 | Upload without `X-Company-Id` / no membership | 401/403 | **Not Verified** |
| 3 | Upload valid PNG avatar (1×1 → processed) | 201/200, returns `/api/media/:id/file`, ~512×512 JPEG | **Pass** (live → **201**, `width:512,height:512,mimeType:image/jpeg`) |
| 4 | Upload PNG logo with alpha | Stored as PNG; metadata stripped | **Not Verified** |
| 5 | Upload WebP letterhead wide image | Max width 1600 | **Not Verified** |
| 6 | Upload non-image / spoofed extension | 400 magic-byte rejection | **Not Verified** |
| 7 | Upload > 8MB | 400 | **Not Verified** |
| 8 | Client rejects > 10MB before upload | UI error, no request | **Not Verified** |
| 9 | `GET /api/media/:id/file` other company | 404 | **Not Verified** |
| 10 | `DELETE /api/media/:id` same company | File removed + 200 | **Not Verified** |
| 11 | Company page logo upload → save → reload | Logo persists | **Not Verified** |
| 12 | New employee photo upload → create | `photoUrl` saved as media URL | **Not Verified** |
| 13 | Role image upload on new/edit | `imageUrl` saved | **Not Verified** |
| 14 | Brand LETTERHEAD/STAMP upload | Uses image field; CR cert still URL | **Not Verified** |
| 15 | Nest `nest build` + web `tsc --noEmit` | Success | **Pass** |

---

## Restart note

After deploy, **restart the API** so Prisma client + `MediaModule` routes load:

```powershell
# from apps/api
npx nest build
$env:CORS_ORIGIN='http://localhost:3000,http://127.0.0.1:3002,http://localhost:3002'
npx nest start
```

Ensure `storage/media/` is writable by the API process.
