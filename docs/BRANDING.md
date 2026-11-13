# ELECTI — Product Branding

**Official software platform name:** ELECTI  
**Arabic brand form:** إلكتي  

## Source of truth

| Surface | Path |
|---------|------|
| Web UI | `apps/web/src/config/branding.ts` |
| API / AI / Swagger | `apps/api/src/common/branding.ts` |
| In-app logo | `apps/web/public/images/electi-logo.png` |
| Favicon / Apple touch | `apps/web/public/favicon.png`, `apple-touch-icon.png` (ELECTI AI mark) |
| Social / Open Graph | `apps/web/public/images/og-share.png` (+ `electi-ai-logo.png`) |

Do not hardcode product names in components. Import `BRAND`, `brandName`, or `brandAiAssistant`.

## What ELECTI is (and is not)

| ELECTI (platform) | Tenant companies (unchanged) |
|-------------------|------------------------------|
| Admin / employee / manager portals | Master Key |
| Login, sidebar, browser titles | Sindabad |
| ELECTI AI Assistant | Future companies |
| Document verify *platform* attribution | Company logos, letterheads, contracts, signatures |

Generic terms such as **HRMS**, **payroll**, and **leave** describe features — they are not product brands and stay as-is.

## Preserved for compatibility (not product branding)

| Item | Reason |
|------|--------|
| Demo login `admin@hr360.local` | Seeded user email; renaming requires a data migration |
| DB role / local DB name `hr360` | Infrastructure identifier |
| Historical QA / audit docs mentioning HR360 | Evidence trail; product docs updated to ELECTI |
| Legacy `hr360-logo.png` | Kept as unused alias copy; UI uses `electi-logo.png` |

## AI branding

User-facing label: **ELECTI AI Assistant** / **مساعد إلكتي الذكي**  
System prompt: identifies as ELECTI AI Assistant and must not confuse platform with tenant company names.
