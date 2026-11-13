# ELECTI — Arabic WhatsApp & Email Report

**Date:** 2026-10-16  
**Overall:** Templates **stub** · Meta Cloud API **BLOCKED** (credentials) · Arabic template corpus **NOT VERIFIED**

---

## WhatsApp

### UI

| Item | Path | Status |
|------|------|--------|
| Communications page | `apps/web/src/app/communications/page.tsx` | **Partial** — header/descriptions bilingual-inline; “Add rule”, integration banner, empty states largely EN |
| Automation rules | same + API | `templateKey` strings (e.g. `leave_approved_v1`) — **stub keys**, not localized bodies |
| Settings integration chip | `apps/web/src/app/settings/SettingsClient.tsx` | Shows WhatsApp connection status label EN |

### API / integration

| Item | Path | Status |
|------|------|--------|
| Inbox list | `apps/api/.../catalog` WhatsApp routes | Demo / DB conversations |
| Send | `POST …/communications/whatsapp/:id/send` | Connected only if `WHATSAPP_TOKEN` **and** `WHATSAPP_PHONE_NUMBER_ID` set |
| Webhook verify | catalog controller | Needs `WHATSAPP_VERIFY_TOKEN` |
| UI banner copy | Communications page | Explicitly: *Not connected until WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID are set* |

**Status:** Meta WhatsApp Cloud delivery **BLOCKED** without env credentials. Even when connected, Arabic template approval / message bodies are **NOT VERIFIED**.

### Template keys observed

- UI default: `leave_approved_v1` (`communications/page.tsx`)
- Triggers: `LEAVE_APPROVED`, `COMPLIANCE_EXPIRING`, `PAYROLL_LOCKED`

No Arabic Meta-approved template content is checked into the web app as a reviewed corpus.

---

## Email

| Area | Finding | Status |
|------|---------|--------|
| Dedicated Arabic email template package | Not found as a first-class localized template module in `apps/web` | **NOT VERIFIED** / absent |
| Employee email fields | Forms collect email; not outbound AR templates | **N/A** |
| Seed demo emails | `apps/api/prisma/seed.ts` (`@masterkey.example`, etc.) | Data only |

Outbound transactional email Arabic copy: **NOT VERIFIED** (treat as **BLOCKED** / unimplemented for localization sign-off).

---

## Employee WhatsApp field (data, not messaging)

| Path | Note | Status |
|------|------|--------|
| `employees/new/page.tsx`, employee detail | Field label “WhatsApp” often EN | **Partial** |

---

## What linguistic review still needs

1. Meta Business Manager Arabic templates (WABA approval) — **BLOCKED** externally  
2. Map `templateKey` → EN/AR bodies with glossary terms  
3. Email subject/body pairs for leave / compliance / payroll if email channel is in scope  
4. Keep **ELECTI** Latin in footers; tenant names **ماستر كي** / **سندباد**

---

## Summary

| Channel | Status |
|---------|--------|
| WhatsApp UI chrome | **Partial** |
| WhatsApp Cloud send | **BLOCKED** on Meta env |
| Arabic WA templates | **NOT VERIFIED** (stub keys only) |
| Arabic email templates | **NOT VERIFIED** / **BLOCKED** for prod claim |

**Master input:** Communications localization is not production-ready.
