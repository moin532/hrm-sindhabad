# AI_WHATSAPP_AUDIT — AI assistant, WhatsApp, automation rules

**Date:** 2026-10-16  
**Method:** Source inspection of `ai.service.ts`, communications catalog methods, web `/ai` + `/communications`.  
**Live WA / OpenAI E2E:** **NOT VERIFIED** (unless noted).

---

## 1) AI Assistant

| Item | Evidence |
|------|----------|
| Service | `apps/api/src/platform/ai/ai.service.ts` |
| Permission | `assertPermission(user, 'ai.use')`; company via `requireCompanyId` |
| Persistence | `aiConversation` / `aiMessage` + `auditEvent` `AI_TOOL` |
| Provider flag | `provider: process.env.OPENAI_API_KEY ? 'openai' : 'local-rules'` |
| UI | `apps/web/src/app/ai/page.tsx` — Ask → `POST /ai/chat`; also TopNavbar `AIChatPanel` |

### Local rule tools (keyword routed)

| Trigger (message contains) | Tool | Extra permission |
|----------------------------|------|------------------|
| leave today / on leave | `leave.active_today` | `leave.read` |
| iqama / expir | `compliance.iqama_expiring` | `compliance.read` |
| policy / handbook / leave policy | `knowledge.search` | `knowledge.read` |
| headcount / how many employee | `employees.count` | `employees.read` |
| else + `OPENAI_API_KEY` | OpenAI chat completions | still no invented payroll claim in system prompt |
| else | Fallback help text | — |

### AI test status

| Check | Result |
|-------|--------|
| Page `/ai` loads (Playwright auth-routes) | **Pass** (HTTP &lt;500) |
| Ask headcount with seeded data | **NV** |
| Permission denial paths | **NV** |
| OpenAI path with key | **NV** / env-dependent |
| Citation / sources UI | **NV** |

---

## 2) WhatsApp messaging

| Item | Evidence |
|------|----------|
| List conversations | `CatalogService.whatsapp` — company-scoped |
| Send | `sendWhatsapp` — `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` → `SENT`, else `QUEUED_DEMO` |
| Webhook verify | `GET …/communications/whatsapp/webhook` — `WHATSAPP_VERIFY_TOKEN` **defaults to `hr360-demo`** |
| Webhook ingest | `POST` `handleWhatsappWebhook` — **`@Public()`**; no signature HMAC |
| Inbound match | `findFirst` on phone **without `companyId`** (SECURITY_AUDIT T3 / W1) |
| UI | `apps/web/src/app/communications/page.tsx` — conversation list + send + automation EntityModal |

### WhatsApp test status

| Check | Result |
|-------|--------|
| `/communications` page load | **Pass** (Playwright) |
| Send with demo queue | **NV** |
| Meta webhook verify challenge | **NV** |
| Inbound message attaches to correct tenant | **Open risk (P2)** — **NV** exploit retest |
| HMAC / required verify token in prod | **Fail (source)** — weak defaults |

---

## 3) Automation rules

| API (catalog) | Behavior |
|---------------|----------|
| `listAutomationRules` / `create` / `update` / `delete` | Company-scoped; channel default `WHATSAPP` |
| `fireAutomationStub` | Finds active WA rules; **console.log** “would send”; notifies up to 5 active memberships — **does not call Meta** |

UI: communications “Add rule” EntityModal; enable/disable via patch (`FORM_TEST_MATRIX` / `ALL_INTERACTIVE_CONTROLS`).

| Check | Result |
|-------|--------|
| Create rule via UI | **NV** |
| Stub fires on domain event | **NV** (depends on call sites of `fireAutomationStub`) |
| Real template send to WhatsApp | **BLOCKED** until WA credentials + non-stub sender |

---

## Severity cross-ref

| ID | From | Status |
|----|------|--------|
| W1 | Weak webhook verify / no signature | Open P2 |
| T3 | Inbound conversation match unscoped | Open P2 |
| — | Automation is stub-only | Expected for demo; not production messaging |

**Verdict:** AI local-rules are permission-aware and company-scoped in source. WhatsApp is demo/stub-grade; do not expose webhook publicly without HMAC + required secrets. Runtime AI/WA flows mostly **NV**.
