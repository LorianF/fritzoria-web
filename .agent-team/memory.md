# Fritzoria-web AI Team Memory

Read this file before every run. Keep entries short, factual, and dated.

## Stack & Verified Connections
- **App:** `fritzoria-bookstore` — Next.js 16.3.6, React 19.3.0, TypeScript 5.9, Tailwind CSS v4, Shadcn, Drizzle ORM, Playwright.
- **Supabase:** Project `Fritzoria`, ref `lcbzlbvahxlnuopzvxkk`, region `ap-southeast-1`, Postgres 17 (`ACTIVE_HEALTHY`).
- **Vercel:** Account `pramutzjr-7262` (`pramutzjr@gmail.com`), project `fritzoria-web` (`prj_isAV90nH1EBLkN86iAhzAxZEib1y`).
- **GitHub:** `gh` CLI authenticated as `LorianF` (`LorianF/fritzoria-web`).
- **Git & Release Note:** Local `git` (`v2.56.1` via WinGet Links) is available on `PATH`; authenticate pushes non-interactively via `gh auth git-credential` (`GIT_TERMINAL_PROMPT=0`). Keep `.agent-team/` local-only (never commit to public `LorianF/fritzoria-web`).

## Design & Anti-Slop Truth
- **Visual Direction:** `DESIGN.md` locked (2026-12-24) to **Navy Blue & White** clothbound editorial bookshop (Dial `ENERGY 2 / RHYTHM 3 / MOTION 1`): pure white `#FFFFFF`, cool porcelain `#F3F6FA`, ice-navy tint `#E3ECF6` / `#E8F0FA`, midnight ink `#0D1B2A`, slate ink `#465569`, clothbound navy `#132B4C` (hover `#1D4273`, deep footer/sidebar `#0F2340`), restrained cobalt accent `#1E4E8C`, semantic alert crimson `#A61B1B`, hairline divider `#D5DFEB`, interactive control border `#66788F` (`>=3:1`), light focus ring `#1E4E8C`, dark focus ring `#93C5FD` / `#8CC2FF`.
- **Quality Filter:** `miqdadbadjuber/anti-slop` (rules `R-01`..`R-40`, `C-3`, mode `during`, mandatory PASS/FAIL Delivery Gate report).
- **Non-UI Scope:** Do not apply UI anti-slop styling rules to pure backend/DB/infra code; use `antislop-code` for comment hygiene only.

## Standard Verification Commands
- `npm run check:frontend` — TypeScript check (`tsconfig.frontend.json`).
- `npm run lint` — ESLint.
- `npm run test:store` — Store logic & admin books tests.
- `npm run test:checkout` — Checkout DB test (PGlite).
- `npm run build` — Production Next.js build.
- `npm test` — Full build + all `tests/*.test.mjs`.

## Approval Gates (Never Skip)
- Destructive DB migrations or live RLS policy changes on Supabase `lcbzlbvahxlnuopzvxkk`.
- Changing `XENDIT_LIVE_ENABLED`, payment flows, or Vercel production env vars.
- Merging PRs into `main` or promoting Vercel deployments to production.
- Deviating from `DESIGN.md` visual identity.

## Learned Notes
- 2026-12-24: Initialized 5-agent team (`Lead`, `UI-Builder`, `Backend-Builder`, `Checker`, `Shipper`).
- 2026-12-24: Locked `DESIGN.md` to Navy Blue & White editorial theme (`#FFFFFF`, `#F3F6FA`, `#132B4C`, `#0F2340`, `#1E4E8C`, `#A61B1B`, `#66788F` interactive borders) after `@verifier` + `@ui-dev` contrast & mobile critique round.
- 2026-12-25: Shipped Phase 1 + Phase 2 to `main` (`a5ed0e1`) and applied additive migrations `202612240004_xendit_live_consistency.sql` + `202612250001_phase2_store_upgrades.sql` on live Supabase (`lcbzlbvahxlnuopzvxkk`). Verified `XENDIT_LIVE_ENABLED="false"` on Vercel production/preview (strict fail-closed, no sandbox fallback).
- 2026-12-25: Phase 2 upgrades landed: DB-generated `books.readable` + `reader_path` SELECT revoked for `anon`/`authenticated`, live `first_page_excerpt` em-dash backfill (0 remaining), slide-over Mini-Cart drawer, Smart Header Search (`role="listbox"`, keyboard nav, recent searches), `/katalog?durasi=quick|deep`, regional PDP shipping-zone ETA, curated pair quick-bundle, synced `reader_states.notes` + `total_pages` + Focus Mode + line-spacing, `/rak-digital` progress cards, homepage `.home-bulletin` newsletter strip, and rate-limited `POST /api/books/waitlist` + Admin waitlist table/CSV.
- 2026-12-25: UI layout guardrails learned: keep `.support-widget` at `left: 16px; bottom: 16px; z-index: 45` (below Radix `z-50` Sheets/Dialogs, clear of right-hand PDP `.purchase-box` ETA & checkout summaries), dismiss toasts on Mini-Cart open, and avoid `.newsletter` class (asserted absent by `tests/live-ui.test.mjs`).
- 2026-12-26: Phase 3 launch-polish shipped to `main` (`bc7b5cf`, zero new DB migrations): paid e-book safety for `ebook_price > 0 && !readable` (`available()` + `isEbookComingSoon()` in `lib/store/logic.ts`, PDP disabled buy + physical switch + e-book waitlist `POST /api/books/waitlist`, `/katalog?format=ebook` notice + physical links, Admin `"E-book tanpa naskah"` alert badges), Navy-White `1200x630` `app/opengraph-image.tsx`, XSS-safe `lib/seo/structured-data.ts` (`BookStore`/`WebSite`/`Book`/`BreadcrumbList` JSON-LD), canonicals/Twitter cards/`noindex` private routes, `/penulis/...` sitemap entries, editorial `app/error.tsx` & `app/global-error.tsx`, query-aware desktop nav active states, native `navigator.share()`, single-`<h1>` order error state, and print CSS hygiene (93/93 tests PASS).
- 2026-12-26: Mobile R-03 reminder: any newly added `[data-slot=button]` inside custom notice/waitlist wrappers needs explicit `min-height: 44px` under `@media (max-width: 767px)` (Shadcn button default is 42px). Keep `auth_leaked_password_protection` (Supabase Auth dashboard) and `XENDIT_LIVE_ENABLED` (post-KYC) tracked as owner dashboard toggles.
- 2026-12-26: Next.js 16.3.6 Turbopack build-cache trap fixed (`0e97ecf`): `experimental.turbopackFileSystemCacheForBuild: false` is now locked in `next.config.ts` and `tests/ui-components.test.mjs` asserts `.mini-cart-sheet`, `.home-bulletin`, `.ebook-catalog-notice`, `.status-alert`, and `.pdp-notice-actions` in `.next/static` so Vercel's restored `.next/cache` never serves stale `globals.css` chunks across deploys.
- 2026-12-26: Phase 4 shipped to `main` (`86a55f8`, zero new DB migrations): WhatsApp CS (`0853-4985-1329` / `6285349851329`) with contextual Indonesian pre-filled messages across PDP, orders, cart/mini-cart, support panel, `/kontak`, `/bantuan`, mobile menu, and footer (zero second floating FAB); Navy-White `<SocialLinks />` (WA + verified Instagram defaults, Admin-configurable TikTok/X/YouTube/Facebook/Threads/Email in `/admin/pengaturan` via `public.store_settings`, synced to `BookStore` JSON-LD `telephone` + `sameAs`); public order tracker (`/lacak` + rate-limited `POST /api/orders/track` with uniform 404 anti-enumeration); checkout Gift Greeting Card (`lib/store/gift-note.ts` in existing `customer_note`); and personal annual Reading Goal on `/rak-digital` + `/akun` (97/97 tests PASS).
- 2026-12-26: Updated `.support-widget` placement guardrail: stays at `right: 16px; bottom: 16px; z-index: 45; align-items: flex-end;` (beneath Radix `z-50` Sheets/Dialogs, clear of left-side PDP WA button, Catalog Filter sidebar, `/rak-digital` heading, and Footer social icons) paired with tighter desktop `.purchase-box` + `.shipping-estimate-box` so expanded Shipping ETA clears `y=740` at `1280x800`.
