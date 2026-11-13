# UI Reference Audit — `corporate-admin`

**Source:** `HR & FINANCE/corporate-admin.zip` → `reference/corporate-admin`  
**Audit date:** 2026-10-15  
**Rule:** This ZIP is the **primary visual identity** for HR360. Do not replace with a generic shadcn dashboard aesthetic.

---

## 3.1 Visual foundations

### Typography

| Token | Value | Source |
|-------|-------|--------|
| Primary font | **Quicksand** (Google font via `next/font`) | `src/app/layout.js` — weights 400, 500, 600 |
| CSS variable | `--font-quicksand` | layout + `tailwind.config.js` `fontFamily.sans` |
| Micro labels | `.label-caps` — 0.625rem, weight 500, letter-spacing `0.28em`, uppercase, color `--muted` | `globals.css` |
| Body | weight 400, line-height 1.7, letter-spacing `0.015em` | `globals.css` `body` |
| Nav item labels | `10px`, uppercase, tracking `0.14em` | `Sidebar.js` |

**Arabic companion (HR360 addition):** pair Quicksand with a high-quality Arabic face (e.g. IBM Plex Sans Arabic or Noto Naskh/Sans Arabic) — not present in reference; required for bilingual parity.

### Color palette (verified)

| Role | Light (product default) | Dark | Source |
|------|-------------------------|------|--------|
| Page background | `#f2f2f2` | `#0f172a` + optional `bg_img.png` | `globals.css` |
| Ink / foreground | `#071d27` (`--foreground`, `--night`, `--ink`) | `#ffffff` | `:root` / theme blocks |
| Soft ink | `#3d4f56` (`--ink-soft`) | — | `:root` |
| Muted | `#6b7a80` (`--muted`) | — | `:root` |
| Mist | `#f7f6f4` (`--mist`) | — | `:root` |
| Grey surface | `#f2f2f2` (`--grey`, sidebar token) | — | `:root` |
| Card | `#ffffff` | gradient `rgba(6,11,38,0.74) → rgba(26,31,55,0.50)` | `#cardColor` |
| Accent (light active bar / focus) | `#D21F1F` | `#0075FF` | Sidebar active bar; light remaps |
| Primary button | `#071d27` → hover `#0a2833` | `#0075FF` | `.dash-primary-btn`, `.auth-lux-btn` |
| Border subtle | `rgba(7, 29, 39, 0.06–0.08)` | `rgba(255,255,255,0.06–0.10)` | header/sidebar/cards |

**Product note:** Master prompt mentioned forest green/gold; **reference ZIP overrides** that palette. HR360 uses corporate-admin colors.

### Surfaces & chrome

- Sidebar: white in light mode (`.dash-sidebar`), width `w-56` (14rem), fixed left
- Header: fixed `.dash-header`, white + bottom border `rgba(7,29,39,0.08)`; offset `left: 14rem` at `lg`
- Main padding: `pt-[5.25rem]`, horizontal `px-4 sm:px-6 lg:px-8`
- Cards: radius ~10–15px, light shadow `0 1px 2px rgba(7,29,39,0.03)`
- Chart cards: `.chart-card` — no backdrop-filter (performance)

### Background atmosphere

| Mechanism | Where | Notes |
|-----------|-------|-------|
| Flat grey page `#f2f2f2` | Light dashboard | Primary app atmosphere — **preserve** |
| Auth dot field | `.auth-dot-field` | Radial 1px grid, masked circle — **preserve** for login |
| Dark mode image | `url('/images/bg_img.png')` | Dark theme only; HR360 defaults light |
| Glass auth card | `.auth-glass` | blur 28px — auth only |

No continuous particle canvas found in light dashboard mode.

### Radius / shadow / spacing

- Auth glass radius: `1.5rem`
- Buttons (lux): `0.9rem`
- Cards: `10px` / `15px` (charts)
- Metric icon circle: 35×35
- Sidebar width: 14rem / mobile drawer 18rem (`w-72`)
- Breakpoints used: 640, 767, 1023/1024, 2560+

---

## 3.2 Animation inventory (verified only)

| Name | File | Trigger | Duration / easing | Behavior |
|------|------|---------|-------------------|----------|
| `lux-orbit` | `globals.css` | `.lux-loader-arc` | 2.8s `cubic-bezier(0.45,0.05,0.55,0.95)` infinite | rotate 360° |
| `lux-breathe` | `globals.css` | `.lux-loader-mark` | 2.8s ease-in-out infinite | scale 0.94↔1, opacity |
| `lux-halo` | `globals.css` | `.lux-loader-halo` | 3.2s ease-in-out infinite | opacity + scale pulse |
| `tour-fade` | `globals.css` | `.tour-card` | 0.22s ease | opacity + translateY(6px) |
| `offer-panorama-pan` | `globals.css` | `.offer-panorama` | 18s ease-in-out alternate infinite | background-position pan |
| `fadeIn` (Tailwind arbitrary) | `AlertContext.js` | toast mount | 0.25s ease | **Referenced but `@keyframes fadeIn` is missing** in `globals.css` |
| Hover transitions | Sidebar/Header/chips | hover | ~0.2s ease | bg/color/border |
| Label float | `.auth-lux-label` | focus/filled | 0.2s ease | top/size |

**Consumer note:** `lux-*`, `tour-fade`, and `offer-panorama-pan` CSS exists; lux/tour/panorama have little or no live JSX usage in the reference. Prefer porting tokens + shell; enable lux loader only where auth loading needs it.

**Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables `.offer-panorama` animation only (verified). HR360 extends reduced-motion to lux-loader (already done in `apps/web` globals).

**Not found:** Framer Motion dependency in `package.json` (reference uses CSS + ApexCharts). No GSAP/Three.js.

**HR360 fix:** define `@keyframes fadeIn` if toast animations are restored; do not claim pixel-perfect unused reference animations.

---

## 3.3 Component inventory

| Component | Path | Status for HR360 |
|-----------|------|------------------|
| `DashboardChrome` | `components/layout/DashboardChrome.js` | **Reuse with minor adaptation** (RTL, company switcher) |
| `Sidebar` | `components/layout/Sidebar.js` | **Extend** — nested HR nav groups |
| `Header` | `components/layout/Header.js` | **Extend** — company/branch/lang/AI |
| `AppShell` | `components/layout/AppShell.js` | **Reuse with minor adaptation** |
| `MetricCard` | `components/ui/MetricCard.js` | **Preserve exactly** (visual) |
| `DataTable` | `components/ui/DataTable.js` | **Extend** |
| `PageHeader` | `components/ui/PageHeader.js` | **Reuse with minor adaptation** |
| `Breadcrumbs` | `components/ui/Breadcrumbs.js` | **Reuse** |
| `StatusBadge` | `components/ui/StatusBadge.js` | **Reuse** |
| `FormField` | `components/ui/FormField.js` | **Extend** |
| `Modal` / Confirmation | `components/ui/*` | **Reuse with minor adaptation** |
| `ModulePage` | `components/modules/ModulePage.js` | **Extend** as list page template |
| Theme/Auth/Data contexts | `contexts/*` | **Rebuild** against real API (keep Theme light-default) |
| Mock CRM datasets | `data/*` | **Unused** for HR360 business data |
| ApexCharts helpers | `lib/charts.js` | **Reuse with minor adaptation** |

---

## 3.4 Layout & interaction character

- Light theme is **forced default** via `localStorage` init script in `layout.js`
- Uppercase sparse navigation copy
- Active nav: left 4px accent bar (`#D21F1F` light / `#0075FF` dark)
- Chips (`.dash-chip`) for header actions
- Mobile: full-height drawer overlay

---

## 3.5 Design tokens → HR360 CSS variables

```css
--background: #f2f2f2;
--foreground: #071d27;
--surface-primary: #ffffff;
--surface-secondary: #f2f2f2;
--surface-elevated: #ffffff;
--surface-mist: #f7f6f4;
--border-subtle: rgba(7, 29, 39, 0.08);
--text-primary: #071d27;
--text-secondary: #3d4f56;
--text-muted: #6b7a80;
--accent-primary: #071d27;
--accent-secondary: #d21f1f;
--accent-dark-mode: #0075ff;
--radius-card: 10px;
--radius-chart: 15px;
--radius-button: 0.9rem;
--shadow-card: 0 1px 2px rgba(7, 29, 39, 0.03);
--shadow-elevated: 0 12px 40px rgba(7, 29, 39, 0.08);
--motion-fast: 0.2s ease;
--motion-standard: 0.25s ease;
--motion-slow: 0.3s ease;
--sidebar-width: 14rem;
--font-latin: var(--font-quicksand);
```

---

## 3.6 Key files to port

1. `src/app/globals.css` (light-theme rules, auth-stage, lux-loader, dash-*, chart-card, tour, reduced-motion)
2. `src/components/layout/DashboardChrome.js` / `Sidebar.js` / `Header.js` / `AppShell.js`
3. `src/components/ui/MetricCard.js`, `DataTable.js`, `PageHeader.js`, `StatusBadge.js`, `Modal.js`
4. `src/contexts/ThemeContext.js` (default light)
5. `tailwind.config.js` font binding
6. Public brand assets — **replace** Aqar/Apex marks with Master Key HR360 assets

---

## 3.7 Screenshots

Reference app was **not** run in this audit pass (avoid unknown install scripts on corrupted caches). Visual regression captures will be taken from HR360 after shell port (`docs/VISUAL_REGRESSION.md`).

---

## Verdict

Port the **light enterprise chrome**: Quicksand, night ink, grey canvas, white cards, uppercase nav, red accent bar, auth dot-field, lux loader. Extend navigation and components for 23 HR modules without changing the recognizable identity.
