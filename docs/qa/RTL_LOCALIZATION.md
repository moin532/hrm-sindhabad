# RTL_LOCALIZATION — locale / Arabic coverage

**Date:** 2026-10-16  
**Method:** Source inspection. Runtime Arabic QA: **NOT VERIFIED**.

---

## How localization works

| Piece | Evidence | Notes |
|-------|----------|-------|
| Locale store | `apps/web/src/stores/locale-store.ts` | Zustand + persist `hr360.locale`; `en` \| `ar` |
| `dir` / `lang` | `setLocale` sets `document.documentElement.dir` to `rtl`/`ltr` and `lang` | Applied from `AppShell` `useEffect` |
| Toggle UI | `TopNavbar.tsx` chip — shows `عربي` when EN, `EN` when AR | Present |
| Root HTML | `app/layout.tsx` hardcodes `<html lang="en">` | Overridden client-side after hydrate |
| Fonts | Quicksand + `IBM_Plex_Sans_Arabic` (`--font-arabic`) in `layout.tsx` | Embedded |
| Nav labels | `config/nav.ts` `labelEn` / `labelAr` + group titles | Sidebar bilingual |
| **next-intl** | Listed in `apps/web/package.json` (`next-intl`) | **Not wired** — no `useTranslations` / `NextIntlClientProvider` imports in `apps/web/src` |

**Conclusion:** Localization is **ad-hoc ternary** (`locale === "ar" ? … : …`), not message catalogs via next-intl.

---

## Coverage gaps (Arabic)

| Area | Pattern | Gap |
|------|---------|-----|
| Shell / nav / many page titles | Dual strings | Relatively covered |
| EntityModal chrome | Hardcoded EN (“Create”, “Edit”, “Cancel”, “Save changes”) | **No AR** in `EntityModal.tsx` |
| ConfirmDialog defaults | “Confirm” / “Cancel” | Call sites sometimes pass AR (logout); many deletes stay EN |
| ViewDetailsModal | “View details” / “Edit” hardcoded EN | **No AR** |
| StudioToolbar | “Save draft”, “Send to review”, … | **EN only** |
| StatusBadge / table headers | Often EN | Mixed |
| Form field labels on some pages | Mixed EN-only placeholders | Gaps on recruitment campaign, finance, etc. |
| API error messages | English from Nest | Shown raw to user |
| Login page | EN copy | **No AR** on public login |
| Learn / verify public pages | Partial / verify mostly EN | Gaps |
| next-intl message files | None found under `apps/web` | Package unused |

---

## RTL layout helpers

| Good | Risk |
|------|------|
| Logical properties in shell (`start-0`, `end-0`, `ms-56`, ` pe`/`ps` where used) | Some absolute panels / charts may still assume LTR |
| Sidebar active bar `start-0` | Data tables, Apex charts, letterhead canvas **NV** in RTL |
| Drawer from `start` | **NV** on Arabic device |

---

## Test status

| Check | Result |
|-------|--------|
| Toggle flips `dir=rtl` in DOM | **NV** (code present) |
| Full nav readable in Arabic | **NV** |
| Modal chrome Arabic | **Fail (source)** — English fixed strings |
| Login Arabic | **Fail (source)** — English only |
| next-intl integration | **N/A / unused** |
| Playwright locale tests | **NOT RUN** |

**Verdict:** Bilingual intent is real for nav/shell; **Arabic coverage incomplete**; next-intl dependency is currently unused.
