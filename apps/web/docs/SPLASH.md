# ELECTI splash screen — “The Gate Opens”

## When it appears
- **First load** of a browser tab session (`sessionStorage` key `electi.splash.seen` absent).
- **After successful login** (`electi.splash.pending=1` set in the login handler).
- **Not** on in-session refreshes or client route changes once `seen` is set.

## Files
| File | Role |
|------|------|
| `src/components/brand/BrandMark.tsx` | Reusable SVG mark (static / animated) |
| `src/components/brand/BrandLogo.tsx` | Sidebar-sized wrapper around `BrandMark` |
| `src/components/brand/SplashScreen.tsx` | Lifecycle: intro → wait → FLIP/fade exit |
| `src/components/brand/splash-markup.ts` | Inline HTML + blocking bootstrap |
| `src/app/splash.css` | Keyframes (transform/opacity only) |
| `src/lib/splash.ts` | Session helpers + timing constants |
| `src/app/layout.tsx` | Injects splash markup before the app shell |

## Motion summary (~2.2s intro)
1. Paper background + faint mashrabiya pattern  
2. Top/bottom bars draw from center  
3. Middle rows appear closed, then open like majlis doors  
4. Soft gold glow in the gap + diagonal sheen  
5. Wordmark / tagline fade up (EN or AR from saved locale)  
6. Exit: logo FLIPs toward the sidebar mark; splash fades (~450ms)

If the app is still loading after 2.6s, the gate “breathes” and a gold hairline progress runs until ready.

`prefers-reduced-motion`: final logo + wordmark, then 200ms crossfade.
