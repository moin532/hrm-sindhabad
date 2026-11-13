# ELECTI — Product Requirements

**Product:** ELECTI  
**Former working name:** Master Key HR360 (retired as product brand)  
**Type:** AI-powered, bilingual (EN/AR), multi-company enterprise HRMS for Saudi Arabia  
**Version:** 0.1 (foundation)

## 1. Vision

A unified Human Resource Operating System for group companies (initially **Master Key** and **Sindabad**) covering workforce administration, payroll, compliance, documents, knowledge, AI assistance, WhatsApp communications, and self-service — with production-grade security and tenant isolation.

## 2. Non-goals (explicit)

- Landing-page-only or UI mock demos without persistence
- Hard-coded company IDs
- Indian statutory payroll (Aadhaar, PAN, IFSC, Indian tax) as universal requirements
- Unofficial WhatsApp automation
- Fabricated government “Connected” statuses
- LLM-based payroll arithmetic

## 3. Primary personas

| Persona | Needs |
|---------|--------|
| Group admin | Cross-company oversight, company switcher “All Companies” |
| Company HR admin | Full HR ops within one legal entity |
| Manager | Team attendance, leave approvals, reviews |
| Employee | Self-service: profile, leave, payslips, documents, requests |
| Payroll officer | Deterministic payroll runs, WPS/bank exports |
| Recruiter | ATS, AI-assisted screening (human decision only) |
| Compliance officer | Iqama/passport/GOSI tracking, expiry tasks |

## 4. Multi-company rules

- Every business record carries validated `companyId` (tenant scope).
- Browser-supplied company IDs are never trusted without server membership + permission checks.
- Users may have different roles per company.
- Company switcher updates UI context; APIs enforce scope.

## 5. Localization

- English LTR and Arabic RTL with equal quality.
- Bilingual employee and company names.
- Document Studio supports EN, AR, and bilingual layouts.

## 6. Design identity

Visual system is **derived from `corporate-admin` reference** (not a generic shadcn dashboard):

- Light enterprise default: white / `#f2f2f2` surfaces, ink `#071d27`
- Quicksand typography
- Uppercase micro-labels (`label-caps`)
- Primary CTA: filled night ink (`#071d27`)
- Accent bar (light): `#D21F1F`
- Preserve auth-stage dot field, lux loader, card language

ELECTI brand naming/logos replace Apex Holdings / Aqar marks. Tenant companies keep their own logos.

## 7. Release phases

See master prompt Parts 16–20. Tracker: `IMPLEMENTATION_PROGRESS.md`.

## 8. Acceptance principles

A feature is complete only when UI ↔ API ↔ DB ↔ AuthZ ↔ tests align, and demo flows A–G pass for implemented scope.
