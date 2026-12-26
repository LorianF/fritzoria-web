# Fritzoria Design Direction

Dial: ENERGY 3 / RHYTHM 3 / MOTION 3

## Design Read
Reading this as: Indonesian independent physical and digital bookstore (`Fritzoria`) for readers of fiction, literature, and non-fiction, set in a commanding **Navy Blue and White** clothbound editorial bookshop language with bold full-bleed dark-navy architectural bands, interactive book showcase motion, and tactile carousels, dial `ENERGY 3 / RHYTHM 3 / MOTION 3`.

## Identity Motif & Visual Decisions (R-01, R-20, R-29, R-30, R-31)
- **Identity Motif:** Italic serif `f.` monogram pressed inside a deep navy clothbound spine block, anchored by dramatic full-bleed Deep Clothbound Navy (`#0F2340` and `#132B4C`) architectural stages alternating with crisp gallery-white shelves, cool porcelain editorial bands, subtle pressed book-spine creases inside 2:3 book jackets, and thin architectural hairline framing. No generic blue-purple gradients, no glassmorphism, no bento mosaics, no decorative glows, and no product cloning (R-01, R-07, R-10, R-13, R-30).
- **Palette Restraint (R-29):** Strictly two core brand navies (`#132B4C` and `#0F2340`) plus one restrained interactive accent (`#1E4E8C`) and one semantic alert crimson (`#A61B1B`) over neutral pure white, cool porcelain, and slate. Zero warm-paper or forest-green remnants (`#FBF8F3`, `#FAF7F2`, `#1B4332`, `#143326`, `#FEF2EB`, `#E6F2EA`, `#EAE4D8`, `#C8D3CB`, `#9A3412`).
- **Why White + Navy Blue (R-31):** Deep clothbound navy (`#0F2340` hero stage, `#132B4C` editorial spotlight, `#0F2340` footer) delivers unmistakable literary drama and high-contrast focal authority, while pure gallery-white (`#FFFFFF`) shelves and cool porcelain (`#F3F6FA`) bands let colorful book jackets shine without turning sterile or flat.
- **Why Typography (R-06, R-31):** `Newsreader` (`--font-serif`, fallback `Georgia, 'Iowan Old Style', Cambria, serif`) brings bookish warmth to headings, brand wordmark, book titles, pull-quotes, and long-form reading; `Plus Jakarta Sans` (`--font-sans`, fallback `'Segoe UI', system-ui, -apple-system, sans-serif`) keeps Indonesian UI labels, metadata, and `tabular-nums` Rupiah prices sharp and scannable.
- **Why Shape & Elevation (R-11, R-12, R-31):** Crisp book-edge corners (`3px` to `6px` radius; no pill-everywhere styling). Flat surfaces grouped by alternating full-bleed band contrast, whitespace, and hairline dividers instead of nested bordered boxes. Strip `shadow-xs` from non-overlay buttons/inputs/selects and keep cards flat without floating drop shadows; apply elevation shadows strictly to overlays (`.site-header[data-scrolled="true"]`, `.search-results`, Mini-Cart `Sheet`, `.look-inside-modal`, `.pdp-sticky-bar`, `.back-to-top`, `.support-launcher`, `.support-widget-panel`, Radix dialogs/popovers) using cool navy tint `rgba(13, 27, 42, 0.06)` to `rgba(13, 27, 42, 0.28)`.
- **Why Rhythm & Composition (R-05, C-3, R-31):** Dramatic 8-band alternating visual rhythm breaking the all-white wall (RHYTHM 3): (1) full-bleed `#0F2340` Deep Navy Hero Slideshow (`4` real-data slides), (2) crisp `#FFFFFF` flat real-facts rule row + tactile Visual Category Cards with live title counts, (3) crisp `#FFFFFF` *Pilihan Minggu Ini* interactive Embla carousel, (4) full-bleed `#132B4C` Deep Navy Asymmetric Editorial Spotlight Spread with desktop 3D book tilt and real excerpt pull-quote, (5) full-bleed `#F3F6FA` Cool Porcelain Mood Curator with smooth crossfade, (6) crisp `#FFFFFF` *Baru Masuk Katalog* Embla carousel + *Sorotan Penulis* fanned mini-cover shelf, (7) Navy-framed interactive *Pride and Prejudice* live miniature reading-page preview + *Fiksi & Sastra* Embla carousel, and (8) Cool Porcelain `.home-bulletin` editorial dispatch + Deep Navy asymmetric 3-column footer. No template trust bars, no fabricated stats/testimonials, no generic 4-column footer.
- **Why Motion (R-19, R-39, R-40, R-31):** MOTION 3 (fluid, tactile bookstore choreography grounded in physical books, strictly GPU-only `opacity` and `transform`, zero CSS `animation-iteration-count: infinite`, zero bounce/float slop). Includes interactive 4-slide `HeroSlideshow` with explicit Play/Pause control (`>5s` auto-advance rule, R-39), swipeable/draggable Embla book carousels, desktop-only 3D book-jacket perspective tilt (`<= ±6deg`, flat at rest so `2:3` geometry never distorts), top `2px` `#1E4E8C` cobalt scroll-progress hairline driven by passive `rAF`, one-shot below-the-fold scroll reveals (NEVER hiding above-the-fold `.home-hero` or Slide 1 LCP cover, R-40), nav/category `scaleX` underline sweep, 1-shot cart-badge pop on qty increment, and smooth tab/panel transitions. All non-essential motion, auto-advance, and 3D tilt disable cleanly under `@media (prefers-reduced-motion: reduce)`.

## Locked CSS Tokens & Verified WCAG AA Contrast (R-25, R-32, R-34)

```css
:root {
  /* Surfaces */
  --background: #FFFFFF;
  --card: #FFFFFF;
  --popover: #FFFFFF;
  --secondary: #F3F6FA;        /* Cool porcelain editorial band */
  --muted: #F3F6FA;
  --accent: #E3ECF6;           /* Ice-navy hover tint & meter/progress track */
  --accent-tint: #E8F0FA;      /* Light cobalt badge/qualified banner/active-option tint */

  /* Ink */
  --foreground: #0D1B2A;       /* Midnight navy ink: 17.39:1 on #FFF, 16.05:1 on #F3F6FA, 15.14:1 on #E8F0FA */
  --card-foreground: #0D1B2A;
  --popover-foreground: #0D1B2A;
  --secondary-foreground: #0D1B2A;
  --accent-foreground: #0D1B2A;
  --muted-foreground: #465569; /* Editorial slate ink: 7.60:1 on #FFF, 7.01:1 on #F3F6FA, 6.37:1 on #E3ECF6 */

  /* Brand Navy (structural & editorial emphasis) */
  --primary: #132B4C;          /* Clothbound navy: 14.21:1 w/ #FFF, 13.11:1 on #F3F6FA, 12.37:1 on #E8F0FA */
  --primary-foreground: #FFFFFF;
  --brand-navy: #132B4C;
  --brand-navy-hover: #1D4273; /* Hover navy: 10.10:1 w/ #FFF, 9.32:1 on #F3F6FA */
  --brand-navy-deep: #0F2340;  /* Footer, admin sidebar, auth story, support header: 15.73:1 w/ #FFF */

  /* Restrained Interactive Accent (links, focus ring, .count, stars, spine meter) */
  --accent-cobalt: #1E4E8C;    /* 8.32:1 on #FFF, 7.68:1 on #F3F6FA, 7.24:1 on #E8F0FA */

  /* Semantic Alert (strictly -XX% discounts, low/out-of-stock, form errors, expired payment, waiting_customer) */
  --destructive: #A61B1B;      /* 7.52:1 on #FFF, 6.87:1 on #FEF2F2 */
  --accent-alert: #A61B1B;
  --alert-tint: #FEF2F2;
  --alert-border: #B44141;     /* 5.09:1 on #FEF2F2, 5.57:1 on #FFF */

  /* Borders & Focus (strict separation of decorative dividers vs interactive controls) */
  --border: #D5DFEB;           /* Decorative dividers, table rows, cover frames ONLY */
  --input: #66788F;            /* ALL interactive control borders: 4.52:1 on #FFF, 4.17:1 on #F3F6FA, 3.79:1 on #E3ECF6 */
  --ring: #1E4E8C;             /* Light-surface :focus-visible outline: 8.32:1 on #FFF */
  --ring-on-dark: #93C5FD;     /* Dark-navy :focus-visible outline: 8.72:1 on #0F2340, 6.23:1 on #1D3B66 */

  /* Typography, Reader Line Heights & Radii */
  --font-serif: var(--font-newsreader), Georgia, 'Iowan Old Style', Cambria, serif;
  --font-sans: var(--font-jakarta), 'Segoe UI', system-ui, -apple-system, sans-serif;
  --reader-lh-compact: 1.65;
  --reader-lh-normal: 1.95;
  --reader-lh-relaxed: 2.2;
  --radius: 0.25rem;

  /* Admin Sidebar */
  --sidebar: #0F2340;
  --sidebar-foreground: #E8EEF5;          /* 13.47:1 on #0F2340 */
  --sidebar-primary: #FFFFFF;
  --sidebar-primary-foreground: #0F2340;  /* 15.73:1 */
  --sidebar-accent: #1D3B66;              /* 11.23:1 w/ #FFFFFF */
  --sidebar-accent-foreground: #FFFFFF;
  --sidebar-border: #5B78A0;              /* Divider-only on #0F2340 (3.48:1); never use on #1D3B66 */
  --sidebar-ring: #93C5FD;                /* 8.72:1 on #0F2340 */
}
```

### Accent Restraint Rules (R-29, Part 3)
- `--brand-navy` (`#132B4C`) owns structural and editorial markers: brand mark, primary CTA buttons, active tabs/pills, Look Inside drop-cap and chapter label, chart bars, progress bar indicators, and deep structural containers (`#0F2340`).
- `--accent-cobalt` (`#1E4E8C`) is the single restrained interactive accent: inline `.text-link` / hover links, light-surface `:focus-visible` ring, header `.count` badge, rating stars, spine meter fill, and favicon bookmark ribbon.
- `--accent-alert` (`#A61B1B`) is strictly semantic: real `-XX%` discount tags, low/out-of-stock states (`.stock-urgent`, `.stock-low`, `.card-state`), `.form-error`, expired payment alerts, and `.support-status.waiting_customer`.

### Status, Badge & Interactive Surface Mapping
- `.status-sim`, `.test-flag`, `.support-status.resolved`, `.free-ship-banner.qualified`, `.payment-countdown`: `#E8F0FA` fill, `#132B4C` text (12.37:1), `#66788F` border (3.93:1; or `#132B4C` for qualified banner).
- `.discount`, `.stock-urgent`, `.form-error`, `.payment-countdown.expired`, `.support-status.waiting_customer`: `#FEF2F2` fill, `#A61B1B` text (6.87:1), `#B44141` border (5.09:1).
- `.sandbox-banner`: `#F3F6FA` fill, `4px solid #132B4C` left state indicator (marks non-live sandbox mode, R-01/R-31), `#0D1B2A` text, `#465569` secondary copy, badge `#FFFFFF` fill / `#132B4C` text / `#66788F` border.
- `.save-book`: `#FFFFFF` fill, `1px solid var(--input)` (`#66788F`, 4.52:1), `#0D1B2A` icon; `.save-book.saved`: `#132B4C` fill/border with `#FFFFFF` icon (14.21:1).
- `.search-wrap form:focus-within`: `border-color: var(--accent-cobalt)` and `box-shadow: 0 0 0 2px rgba(30, 78, 140, 0.2)`.
- Dark-surface `:focus-visible` override: `outline: 2px solid var(--ring-on-dark)` (`#93C5FD`) inside `.home-hero`, `.spotlight-spread`, `footer`, `.admin-sidebar`, `.auth-story`, and `.support-widget-panel > header`; `outline: 2px solid #8CC2FF` inside `.reader-dark` and `.look-inside-modal.tint-night`.

## Copy, Typography & Icon Hygiene (R-02, R-04, R-06, R-08, R-09, R-15, R-16)
- **No em dashes (`—`):** Zero em dashes in all agent-authored UI copy, tooltips, notifications, quote citations, reading notes placeholders, waitlist/bulletin copy, and database excerpts (use comma, period, colon, or parentheses).
- **No wide-tracked all-caps eyebrow badges (R-09):** Remove `.eyebrow` uppercase + letter-spacing ornaments above headings; omit redundant eyebrows where the heading already names the section, or render concise sentence-case metadata when it adds real information.
- **No decorative button arrows (R-08):** Strip decorative `ArrowRight` / `↗` icons from CTA buttons and links. Keep directional `ArrowLeft` / `ArrowRight` strictly on functional previous/next pagination controls (Reader pager and Look Inside pager) and explicit back links.
- **Minimum readable micro-copy:** Keep all badge/helper labels (`.test-flag`, `.sandbox-banner > span`, `.checkout-progress li`, `.support-message time`, `.payment-countdown`) at `>= 11px` with restrained tracking.

## Component Specifications (Core Storefront)

### Header, Smart Search & Mobile Navigation (`<= 767px`, R-03, R-32, R-39)
- Pure white `#FFFFFF` sticky header with `#D5DFEB` hairline bottom rule and `#132B4C` `f.` brand mark. Active desktop navigation underline uses `2px solid #132B4C`.
- **Single-row mobile top bar (`<= 767px`):** Budget widths carefully (`padding-inline: 16px`, tight gaps `4px`, `grid-template-columns: auto minmax(0, 1fr) auto` on row 1 while Search sits full-width on row 2): labeled `Menu` button (`min-height: 44px`, compact horizontal padding), compact `Fritzoria` brand (`18px` to `19px`, `26x30px` `f.` mark), and three `44x44px` action controls (Wishlist, Account, Cart) so 360px to 390px viewports stay strictly single-row with zero icon wrapping above Search and zero horizontal overflow.
- **Smart Header Search (`.search-wrap`, `.search-results`):**
  - Clear (`X`) `<button type="button">` inside the search bar whenever `q` is non-empty (`aria-label="Hapus pencarian"`, `>= 32px` desktop / `40px` mobile inside `44px` bar, `#465569` icon, hover `#0D1B2A`).
  - Persist up to 5 recent search queries in `localStorage` (`fritzoria-recent-searches`); when focused with empty query, show removable recent search chips (`1px solid var(--input)`, `#FFFFFF` fill, `min-height: 36px` desktop / `44px` mobile) + `"Hapus riwayat"` action above `"Baru dilihat"`.
  - Popover `.search-results` uses `max-height: min(60dvh, 420px); overflow-y: auto;` so mobile keyboards/viewports never clip items.
  - Full keyboard listbox navigation (`role="listbox"`, `role="option"`, `aria-activedescendant`): `ArrowDown`/`ArrowUp` moves highlight (`background: var(--accent-tint)`, `#0D1B2A` text at 15.14:1), `Enter` navigates to highlighted option (or submits search), `Escape` closes popover.
  - Each book match displays 2:3 cover, serif title, author, `tabular-nums` price (`money(book.price)`), and short reading duration (`estimate.shortDuration`).

### Hero, Book Shelves, Cards & Editorial Bulletin (`/` + `/katalog`, R-03, R-12, R-14, R-40)
- Pure white `.home-hero` with deep navy primary CTA (`#132B4C`, hover `#1D4273`), outline secondary CTA (`#66788F` border), and three eager `fetchPriority="high"` 2:3 covers framed on `#F3F6FA` with `#D5DFEB` hairline (hover `#1E4E8C`).
- Book cards stay flat and unboxed on white; covers enforce strict `aspect-ratio: 2 / 3`.
- **Card Actions & Tap Targets:** Keep `.card-actions` `flex-wrap: nowrap` with `.card-add` (`height: auto; min-height: 40px` desktop / `44px` mobile; `white-space: normal; line-height: 1.25`) paired beside a `flex-shrink: 0` `.card-preview-btn` (`40x40px` desktop, `44x44px` mobile, `#66788F` border, `#132B4C` icon). `.save-book` also meets `44x44px` on mobile (`<= 767px`). `.reading-badge-compact` wraps cleanly with `> span { white-space: nowrap; }`.
- **Catalog Duration Filter & Sort (`/katalog`):**
  - Add `Durasi baca` filter in `.filters` synced to `?durasi=quick` (`Bacaan cepat, <= 3,5 jam`) and `?durasi=deep` (`Bacaan mendalam, > 3,5 jam`), plus duration sorts (`singkat`: `Bacaan tersingkat`, `panjang`: `Bacaan terpanjang`).
  - Surface active `durasi` as a removable `.filter-chip` in `.active-filters`.
  - Homepage `MoodCurator` `"Jelajahi mood ini di katalog"` link preserves BOTH active `mood` and `durasi` query params.
- **Editorial Bulletin Band (`.home-bulletin` on `/`):**
  - Uses class `.home-bulletin` (never `.newsletter`) at the bottom of Homepage `/` above `<footer>`, matching RHYTHM 3 editorial pacing.
  - Flat cool porcelain `#F3F6FA` surface (`border-top: 1px solid #D5DFEB`, `border-radius: 4px`, zero drop shadow, zero nested boxes). Two-column horizontal layout on desktop (`minmax(0, 1.1fr) minmax(0, 1fr)`), stacked single-column on `<= 767px`.
  - Left column: heading `"Buletin Rak Baru"` + one specific sentence explaining real updates (judul baru di katalog dan edisi bacaan klasik gratis; zero fake subscriber counts, zero buzzwords).
  - Right column: visible `<label for="home-bulletin-email">`, email `<Input>` (`1px solid #66788F`), and Navy `"Berlangganan"` button (`min-height: 44px`), wired to `subscribeRemoteNewsletter()` with distinct loading, created, already-subscribed (`#E8F0FA` + `#132B4C`), and error (`#FEF2F2` + `#A61B1B`) states (R-27).

### Mood Curator, PDP Reading Tools, Shipping Estimator, Pair Bundle & Waitlist (`/buku/[slug]`)
- **Mood Curator:** Flat editorial surface, `.mood-tab` styled with `1px solid var(--input)` (`#66788F`) on `#FFFFFF` (active: `#132B4C` fill + `#FFFFFF` text), `.mood-duration-pill` with `1px solid var(--input)` (active: `#E8F0FA` fill + `#132B4C` border and text).
- **PDP Reading Badge & Mood Links:** `.reading-badge` sits on `#F3F6FA` with `#D5DFEB` top/bottom hairline. `.reading-pace-pill` and `.pdp-mood-chip` carry explicit `1px solid var(--input)` (`#66788F`), `gap: 8px`, `min-height: 36px` desktop / `44px` mobile, `#FFFFFF` background, and `#132B4C` active fill with `#FFFFFF` text. `.product-media [data-slot=button]` wraps cleanly (`white-space: normal; height: auto; min-height: 44px`).
- **Regional Shipping-Zone Estimator (`.shipping-check`):**
  - Powered by `estimateShippingZone(destination, combinedSubtotal)` in `lib/store/logic.ts` (regional Indonesian tiers: Jabodetabek, Jawa, Sumatra/Bali/NTB, Kalimantan/Sulawesi, Maluku/Papua) and combines current `qty * price` with existing physical cart subtotal.
  - Displays a flat `#F3F6FA` estimate note inside `.shipping-check` with honest `"Estimasi waktu kirim"` range, regular/express tariff, and clear free-shipping qualification status (`#132B4C` bold when qualified).
- **Curated Pair Quick-Bundle (`.pair-bundle-bar`):**
  - Rendered as a flat `#F3F6FA` bar (`border-top` & `border-bottom: 1px solid #D5DFEB`, zero nested card borders) directly above the `"Pasangan baca serasi"` grid when both the current book and top paired book are purchasable in-stock physical editions.
  - Shows both titles, combined `tabular-nums` total, remaining gap to `Rp250.000` (or `"Gratis ongkir terpenuhi"`), and a single Navy `"Bawa berpasangan"` CTA (`min-height: 44px` mobile) that adds both to cart in one action. Stacks vertically on `<= 767px`.
- **Preorder & Restock Waitlist (`.pdp-waitlist`):**
  - Rendered inside `.purchase-box` ONLY when `b.preorder || (format === "fisik" && b.stock === 0)` (so in-stock `.purchase-box` height and desktop `"Cek"` clearance above `"Chat CS"` stay completely unaffected!).
  - Flat `#F3F6FA` surface (`border-top: 1px solid #D5DFEB`), concise heading `"Ingatkan saat tersedia"`, prefilled email `<Input>` if signed in (`1px solid #66788F`), Navy `"Daftar pengingat"` button (`min-height: 44px`), backed by `POST /api/books/waitlist` with explicit loading, `created`, `exists`, and error states (R-27).

### Floating Support ("Chat CS") Overlap Prevention (R-03)
- **Desktop (`> 767px`):** Tighten `.purchase-box` vertical spacing (`padding: 20px` and compact inner margins) so `.shipping-check` and its `"Cek"` button clear the bottom-right launcher at `1280x800`; reserve `padding-bottom: 96px` on `main#main > .wrap`. `.support-launcher` uses `#132B4C` fill, `border: 1px solid #5B78A0` (clean edge over `#0F2340` footer), `#FFFFFF` text, hover `#1D4273`, at `right: 16px; bottom: 16px`.
- **Mobile (`<= 767px`):** Hide the floating `.support-widget` launcher on mobile viewports and keep `"Chat CS"` directly accessible inside the mobile `Menu` Sheet and footer `Layanan` links (`/kontak`), guaranteeing zero overlap with `"Lihat semua"` links, cards, or PDP controls.

### Slide-Over Mini-Cart Drawer, Cart Fillers & Checkout / Order Feedback
- **Slide-Over Mini-Cart Drawer (`.mini-cart-sheet`):**
  - Triggered by the header Cart `<button type="button" aria-label="Keranjang">` (`44x44px`, keeping the exact single-row mobile header budget at `360px` to `390px`) on storefront routes; on `/keranjang` and `/checkout`, header Cart remains a direct `<Link href="/keranjang">` to avoid drawer-over-cart redundancy.
  - Uses Radix `Sheet` (`side="right"`), width `min(420px, 100vw)`, `#FFFFFF` background, overlay shadow `0 24px 64px rgba(13, 27, 42, 0.24)`, `Escape`-closable, with sticky header, scrollable item body, and sticky footer with `padding-bottom: calc(16px + env(safe-area-inset-bottom))`.
  - Contains: live `Rp250.000` free-shipping progress bar (`.free-ship-banner`), item list with 2:3 thumbnails, `+/-` qty stepper (`>= 44x44px` on mobile), `"Simpan ke wishlist"` & remove actions, active eligible voucher preview strip from `public.vouchers` (showing code and estimated `Hemat Rp...`), `tabular-nums` subtotal, primary Navy `"Lanjut checkout"` (`/checkout`), and outline `"Buka keranjang penuh"` (`/keranjang`). Empty state shows honest message + `"Lihat katalog"` link (R-27).
- **Cart Page (`/keranjang`) Upgrades:**
  - Add `"Simpan ke wishlist"` action alongside `"Hapus"` on each `.cart-row` (moves item cleanly to wishlist and removes from cart with toast feedback).
  - When `t.physical && !shipGoal.qualified`, render `.cart-fillers` (`"Lengkapi untuk gratis ongkir"`) below the cart list using `suggestFreeShippingFillers(books, cart, shipGoal.remaining, 3)`: flat hairline-separated rows with 2:3 cover, title, author, `tabular-nums` price, and outline `"Tambah"` button (`1px solid #66788F`, `>= 44px` mobile).
- **Checkout & Order Detail Clarity (`/checkout`, `/pesanan/[id]`):**
  - Flatten nested borders; interactive method/courier/format cards use `1px solid var(--input)` (`#66788F`) and `2px solid #132B4C` + `#E8F0FA` when chosen. Zero hover `translateY` lift.
  - Voucher chips in COD, Live Xendit, and Guest Simulation checkout display real computed savings (`Hemat Rp...`) when eligible, and preserve applied voucher state when toggling between COD and Live Xendit.
  - On `/pesanan/[id]` (`OrderDetail`) for active Xendit `Menunggu pembayaran` orders with `o.paymentExpiresAt`: render a calm, non-pulsing `.payment-countdown` badge (`#E8F0FA` bg, `#132B4C` text `12.37:1`, `#66788F` border, `tabular-nums`, updated once per minute, MOTION 1) showing `"Sisa waktu bayar: ±XX menit"` (or semantic alert `.payment-countdown.expired` `#FEF2F2`/`#A61B1B`/`#B44141` once past deadline) paired with `"Periksa status pembayaran"`, clear 30-minute auto-expiry copy matching `202612240004`, and a `"Hubungi CS"` link.

### Look Inside Modal
- Overlay shadow uses `0 24px 64px rgba(13, 27, 42, 0.28)` on backdrop `rgba(13, 27, 42, 0.56)`.
- Guard `.has-dropcap` so it activates only when paragraph 1 begins with a letter (not opening quotes). Style with crisp `Newsreader` metrics (`font-size: 2.8em; line-height: 0.85; margin: 2px 6px 0 0; padding: 0; font-weight: 600; color: var(--brand-navy)` in paper/sepia, `#8CC2FF` in night).
- `.look-inside-chapter` uses crisp sentence-case bold (`13px`, no uppercase wide tracking, `#132B4C` in paper/sepia, `#8CC2FF` in night).
- Tints:
  - **Paper (default):** `#FFFFFF` body, `#F3F6FA` toolbar, `#0D1B2A` ink, `#465569` muted, `#66788F` chip border, active chip `#132B4C` + `#FFFFFF`.
  - **Sepia (`.tint-sepia`):** `#F6EFE2` body, `#EAE0CC` toolbar, `#EFE5D3` footer, `#231D16` ink (14.59:1), `#594D3F` muted (7.18:1 / 6.27:1), `#132B4C` chapter/drop-cap (12.43:1), `#736554` chip border (4.94:1 / 4.31:1), active chip `#132B4C` + `#FFFFFF`.
  - **Night (`.tint-night`):** `#121E30` body, `#0D1726` toolbar/footer, `#EBF0F7` ink (14.62:1), `#A9B9CE` muted (8.39:1 / 9.01:1), `#8CC2FF` chapter/drop-cap (8.99:1), `#1A2940` chip/button bg with `#758CA8` border (4.23:1), active chip `#8CC2FF` bg + `#0B1320` ink (9.99:1), `.icon-button` `#EBF0F7` (hover `#1A2940` + `#FFFFFF`, 14.63:1), `:focus-visible` `#8CC2FF` (8.99:1).

### Digital Shelf (`/rak-digital`) & Reading Room (`/baca/[slug]`, R-25, R-32, R-34)
- **Digital Shelf Progress (`/rak-digital`):**
  - Both `.free-reader-banner` (*Pride and Prejudice*) and every owned e-book card in `.shelf-grid` display real reading progress backed by `state.progress`, `state.totalPages`, `state.bookmarks`, and `state.notes`: Shadcn `Progress` bar (`#E3ECF6` track / `#132B4C` fill), real percentage when `totalPages` is known (or `"Halaman X"` otherwise; zero fabricated percentages per R-17), bookmark + note count summary (`"3 bookmark · 2 catatan"`), and contextual CTA (`"Lanjutkan membaca (Hal. X)"` when `page > 0`, else `"Mulai membaca"`).
- **Reading Room Controls (`/baca/[slug]`):**
  - **Tabbed Sidebar (`role="tablist"`):** Three compact tabs (`Navigasi` | `Bookmark` | `Catatan`) keep the sidebar concise on desktop and stacked single-column on `<= 767px` (`>= 44px` tap targets).
  - **Typography & Preferences:** Persist `{ size, theme, lineSpacing }` (`compact` `1.65`, `normal` `1.95`, `relaxed` `2.2`) in `localStorage` (`fritzoria-reader-prefs-v1`), applied via `--reader-lh-compact/normal/relaxed`.
  - **Synced Reading Notes (`Catatan` tab):** Attach a margin note (optional quote snippet + body 1 to 600 chars) to current page and chapter, synced to Supabase `reader_states.notes` for signed-in users and `localStorage` for guests. Flat hairline-separated note list with page jump button, one-click `"Salin"` (citation format without em dash: `"{quote}" ({title}, {author}, Hal. {page})`), and `"Hapus"`.
  - **Focus Mode (`.reader-focus`, shortcut `F`):** Toggled from `.reader-top` (`"Mode fokus"` / `"Keluar mode fokus"`, `>= 44px` mobile); hides sidebar and centers `.reading-page` at `max-width: 740px; margin-inline: auto;`.
  - **Keyboard Shortcuts:** `ArrowLeft`/`ArrowRight` pages, `B` bookmark toggle, `F` focus mode (strictly ignored when focus is inside `input`, `textarea`, `select`, or `contentEditable`).
- **Three Verified Reader Modes (applied across prose, controls, tabs, note cards, textareas, and select chevrons):**
  - **Light (`.reader-light`):** `#F3F6FA` shell, `#FFFFFF` page, `#0D1B2A` ink (17.39:1), `#465569` muted (7.60:1), `#1E4E8C` links (hover `#132B4C`), `#66788F` control & tab borders (4.52:1 / 4.17:1), active tab/chip `#132B4C` + `#FFFFFF` (14.21:1), `<mark>` `#FDE68A` + `#0D1B2A` (13.97:1), dividers `#D5DFEB`.
  - **Sepia (`.reader-paper`):** `#EDE4D3` shell, `#F6EFE2` page, `#231D16` ink (14.59:1; 15.61:1 on `#FBF7EF` controls), `#594D3F` muted & select chevrons (7.18:1 / 7.68:1), `#13345C` links (10.97:1, hover `#0D1B2A` 15.21:1), `#736554` control & tab borders (5.29:1 on `#FBF7EF`, 4.94:1 page, 4.47:1 shell), active tab/chip `#132B4C` + `#FFFFFF` (14.21:1), dividers `#D2C5AE`.
  - **Dark (`.reader-dark`):** `#0B1320` shell, `#121E30` page, `#EBF0F7` ink (14.62:1), `#A9B9CE` muted & select chevrons (`opacity: 1`, 8.39:1 page / 7.33:1 input), `#8CC2FF` links (8.99:1), **`a:hover`, `.text-link:hover`, `.source-link:hover`: `#CBE4FF` (12.82:1 on `#121E30`, 14.25:1 on `#0B1320`)**, inputs/textareas/selects/tabs/outline buttons `#1A2940` bg / `#EBF0F7` ink (12.78:1) / `#758CA8` border (4.23:1 on `#1A2940`, 5.38:1 on `#0B1320`), active tab/chip & primary pager button `#8CC2FF` bg / `#0B1320` ink (9.99:1, hover `#A8D3FF` 11.90:1), `.icon-button:hover` `#1A2940` + `#FFFFFF` (14.63:1), `:focus-visible` `#8CC2FF` (7.86:1 to 9.99:1), `<mark>` `#FDE047` + `#0D1B2A` (13.19:1), dividers `#263852`.

### Admin Studio, Charts, Metadata, Open Graph & Footer
- **Admin Waitlist, E-book Audit & Charts:** Admin Studio exposes a `"Daftar tunggu stok"` panel (matching the Newsletter table & CSV export pattern, using `loadBookWaitlist()` + `waitlistToCsv()`). Overview `"Perlu perhatian"` and `/admin/produk` rows flag any book satisfying `isEbookComingSoon(b)` (`ebookPrice !== undefined && !readable`) with a semantic alert badge (`#FEF2F2` fill, `#A61B1B` ink 6.87:1, `#B44141` border 5.09:1, `>= 11px`, sentence-case `"E-book tanpa naskah"`). `components/store/admin-charts.tsx` uses CSS tokens resolving to `#132B4C` bars (14.21:1), `#465569` axes (7.60:1), and `#D5DFEB` grid/tooltip borders.
- **Public Book Projection Contract:** Storefront & admin client queries select `PUBLIC_BOOK_COLUMNS` (including stored generated `readable: boolean`, never `select("*")` and never `reader_path`).
- **Metadata, Open Graph (`app/opengraph-image.tsx`), SEO & Favicon:**
  - `viewport.themeColor: "#0F2340"` in `app/layout.tsx`; `public/favicon.svg` mirrored to `#FFFFFF` frame, `#132B4C` cloth spine, `#1E4E8C` bookmark ribbon, and `#FFFFFF` italic `f.`.
  - `app/opengraph-image.tsx` (`1200x630`, `image/png`, `next/og`): deep clothbound navy `#0F2340` ground, crisp architectural white inset border rule (`rgba(255, 255, 255, 0.22)`), reversed `#FFFFFF` / `#0F2340` italic `f.` spine mark + `"Fritzoria"` wordmark, `"Toko Buku Fisik & Bacaan Digital"` headline (`#FFFFFF`), concise subtitle (`#E8EEF5`, 13.47:1), footer domain (`#B6C7DC`, 9.13:1), and `#1E4E8C` vertical right-edge bookmark ribbon (`14px`). Zero gradients, zero glows, zero fake metrics (R-01, R-13, R-17).
  - Canonical & Social Tags: `alternates.canonical` and `twitter: { card: "summary_large_image" }` across indexable routes; `/buku/[slug]` sets `openGraph.images` to the book's actual cover (when valid `https://` or `/...` URL); all private/transactional routes in `NOINDEX_ROOTS` emit `robots: { index: false, follow: false }`.
  - Structured Data (`lib/seo/structured-data.ts`): Homepage emits `BookStore` + `WebSite` (`SearchAction`); `/buku/[slug]` emits `Book` + `Offer` (physical `InStock`/`OutOfStock`/`PreOrder`; e-book `Offer` ONLY when `isEbookPurchasable(book)`, never advertising unreadable e-books; zero invented `AggregateRating`) + `BreadcrumbList`, serialized via XSS-safe `safeJsonLd()`.
- **Editorial Error Boundaries (`app/error.tsx`, `app/global-error.tsx`) & Print Invoice:**
  - Both error boundaries match the Navy Blue & White editorial geometry of `app/not-found.tsx`: Fritzoria `f.` brand link (`/`), single `<h1>` (`"Halaman belum dapat dimuat"`), concise Indonesian recovery copy, Navy `"Coba muat ulang"` (`>= 44px`), outline `"Kembali ke beranda"` (`/`), and `"Hubungi CS"` (`/kontak`). `app/global-error.tsx` wraps `<html lang="id"><body>` with self-contained inline Navy-White styles so recovery stays legible if stylesheets fail.
  - `@media print` hides `.home-bulletin`, `.cart-fillers`, and interactive utility controls so `/invoice/[id]` prints cleanly.
- **Footer:** `#0F2340` navy ground, preserved asymmetric 3-column layout (brand + Belanja + Layanan, R-05), `#FFFFFF` headings and brand mark reverse (`#FFFFFF` box / `#0F2340` `f.`), `#E8EEF5` links (13.47:1; hover `#FFFFFF` + underline), `#B6C7DC` secondary copy (9.13:1), hairline rule `rgba(255, 255, 255, 0.18)`, and `#93C5FD` focus-visible ring (8.72:1). Inside `.footer-brand`, display crisp `44x44px` `.social-links-footer` icon buttons (default verified WhatsApp `0853-4985-1329` + Instagram `@pramzjr`, plus any Admin-configured TikTok/X/YouTube/Facebook/Threads/Email) and a readable WhatsApp CS number + operational hours line, replacing any duplicate lone social text link in `.footer-bottom`.

### Paid E-book Safety & Storefront Polish (Phase 3)
- **PDP E-book Coming Soon (`/buku/[slug]`):** Keep the `E-book` radio selectable with explicit `aria-label="E-book"` on `<RadioGroupItem>` (preserving `tests/qa-ui.test.mjs`) while displaying `"Naskah belum tersedia"` as its secondary label when `isEbookComingSoon(b)` (never an actionable price tag for an unreadable edition). Keep `"Tambah ke keranjang"` and `"Beli sekarang"` disabled, provide a one-click `"Beralih ke Buku fisik"` button and `"Baca klasik gratis"` link in the notice, and render `.pdp-waitlist` (`format: "ebook"`, heading `"Ingatkan saat e-book tersedia"`) inside `.purchase-box` ONLY while `format === "ebook" && isEbookComingSoon(b)` so physical in-stock `.purchase-box` height stays compact.
- **Catalog E-book View (`/katalog?format=ebook`):** Filter `stok=1` using `isEbookPurchasable(b)`. When zero paid e-books are purchasable yet, display a flat cool-porcelain `.ebook-catalog-notice` (`#F3F6FA`, `border-left: 4px solid #132B4C`) pointing to free 61-chapter *Pride and Prejudice* (`/baca/pride-and-prejudice`) and physical catalog (`/katalog?format=fisik`). On unreadable e-book `Card` entries, show `<p className="card-state">Naskah e-book belum tersedia</p>` and offer a working outline `"Lihat edisi fisik"` link (`/buku/${book.slug}`) whenever physical stock is available.
- **Desktop Nav, Mobile Share & Landmarks:** Desktop nav highlights `Pilihan`, `Baru`, `E-book`, and `Preorder` accurately by matching both `pathname` and query params (`koleksi`, `urut`, `format`, keeping `Katalog` active only when no preset query is set). PDP `"Bagikan buku"` invokes native `navigator.share()` on supported devices (ignoring `AbortError`) with clipboard fallback. `Orders` error state preserves `<h1>Pesanan saya</h1>` (R-39).

### WhatsApp CS (`0853-4985-1329`), Social Links, Public Tracking, Gift Card & Reading Goal (Phase 4)
- **WhatsApp Integration (`https://wa.me/6285349851329`, ZERO second floating FAB):**
  - Keep a single bottom-right `.support-widget` launcher (`right: 16px; bottom: 16px; z-index: 45; align-items: flex-end;`, hidden on `<= 767px` mobile). Never stack a second floating WhatsApp FAB.
  - Place contextual, pre-filled Indonesian WhatsApp actions (zero em dashes in pre-filled messages) across:
    - **PDP (`/buku/[slug]`):** `"Tanya via WhatsApp"` outline action inside `.product-media` beneath `"Bagikan buku"` (keeps `.purchase-box` height untouched on `1280x800`), pre-filled with book title, author, format/stock state, and URL.
    - **Order Detail (`/pesanan/[id]` & `CodOrder`) & `/lacak`:** `"Tanya pesanan via WhatsApp"` pre-filled with order number, status, and payment method.
    - **Cart (`/keranjang`) & Mini-Cart Drawer:** compact `"Tanya pesanan via WhatsApp"` text-link when cart is non-empty (`buildCartWhatsAppUrl`).
    - **Support Widget Panel (`.support-widget-panel`):** flat cool-porcelain `.support-wa-bar` inside the open drawer (`"Butuh balasan cepat? WhatsApp 0853-4985-1329"`) visible to BOTH guests and signed-in readers.
    - **`/kontak`, `/bantuan`, Mobile `Menu` Sheet & Footer:** direct `"Chat WhatsApp (0853-4985-1329)"` action + operational hours so guests always have an immediate human contact path without hitting a login wall.
- **Standard Social Media Buttons (`<SocialLinks variant="footer" | "surface" />`, R-24 Honest):**
  - Crisp inline vector SVG icons (WhatsApp, Instagram, TikTok, X, YouTube, Facebook, Threads, Email) strictly styled in Navy Blue & White (no neon/rainbow brand-color clutter, no emoji, zero fake 404 handles).
  - **Footer Variant (`.social-links-footer` on `#0F2340`):** `44x44px` square-edged (`border-radius: 4px`, `gap: 10px`) icon buttons; rest `#1A345B` fill, `1px solid #7A98BF` border (5.30:1 vs `#0F2340`), `#FFFFFF` icon (12.45:1); hover `#FFFFFF` fill + `#0F2340` icon (15.73:1); `:focus-visible` `2px solid #93C5FD` (8.72:1).
  - **Surface Variant (`.social-links-surface` on `#FFFFFF` / `#F3F6FA`):** rectangular labeled icon + text buttons (`min-height: 44px`, `padding: 0 14px`, `border-radius: 4px`, `#FFFFFF` fill, `1px solid #66788F` 4.52:1 border, `#0D1B2A` text/icon 17.39:1; hover `#E8F0FA` fill + `#132B4C` border/text 12.37:1).
  - Verified defaults rendered immediately: **WhatsApp (`0853-4985-1329`)** and **Instagram (`https://www.instagram.com/pramzjr/`)**. Optional platforms (TikTok, X, YouTube, Facebook, Threads, Email) render automatically once saved with a valid URL in Admin Studio and populate `BookStore.sameAs` + `telephone` in JSON-LD.
- **Admin Studio Storefront & Social Settings (`/admin/pengaturan`):**
  - Stored in existing `public.store_settings` (zero new DB migrations; clearing an optional field deletes its row to respect `char_length(value) between 1 and 500`).
  - Edits `home_banner`, `contact_whatsapp`, `contact_hours`, `contact_email`, and `social_instagram` / `social_tiktok` / `social_x` / `social_youtube` / `social_facebook` / `social_threads` with live `<SocialLinks />` preview and strict URL/phone validation.
- **Public Order Tracking (`/lacak` + `POST /api/orders/track`):**
  - Public indexable page linked from Desktop nav `"Lacak pesanan"`, Footer `Layanan`, `/bantuan`, and Mobile `Menu` Sheet (and listed in `app/sitemap.ts`).
  - Clean flat Navy-White lookup form (`Nomor pesanan` + `Email atau 4 digit terakhir nomor HP`, `>=44px` inputs/button on mobile) backed by rate-limited `POST /api/orders/track` (uniform `404` on mismatch, zero PII/address/phone leak), local `FR-SIM-...` lookup support, 1-click chips for signed-in users' recent orders, `OrderStepper`, timeline, `"Salin resi"`, and `"Tanya pesanan via WhatsApp"`.
- **Checkout Gift Greeting Card (`.gift-card-box`):**
  - Optional `"Kirim sebagai kado (gratis kartu ucapan)"` toggle inside COD, Xendit Live, and Guest Simulation checkout revealing `Nama pengirim` (optional) + `Pesan kartu ucapan` (respecting the existing `300`-char `note` limit via `encodeGiftNote()` / `parseOrderNote()`, zero DB migration). Rendered as a crisp `#F3F6FA` editorial card (`border-left: 3px solid #132B4C`) on `/pesanan/[id]`, `CodOrder`, and printable `/invoice/[id]`.
- **Personal Reading Goal & Stats (`.reading-goal-card` on `/rak-digital` + `/akun`):**
  - Purely grounded in real user reading data (`state.progress`, `state.totalPages`, `state.bookmarks`, `state.notes`, owned e-books; zero fabricated metrics per R-17), with editable annual book target (`6`, `12`, `24`, or `+/-`, `>=44px` mobile controls) persisted in `fritzoria-reading-goal-v1`, `Progress` bar, and `"Aktivitas membaca"` resume card on `/akun`.

### Flagship Motion (`MOTION 2`), Visual Craft, Weight-Aware Shipping & Pro Operations (Phase 5)
- **Editorial Scroll Reveal (`components/store/reveal.tsx`):**
  - One-shot `IntersectionObserver` wrapper (`opacity 0 -> 1`, `translateY(14px) -> 0`, `420ms cubic-bezier(0.22, 1, 0.36, 1)`) applied ONLY to below-the-fold sections (`.collection`, `.spotlight-spread`, `.mood-curator`, `.featured-authors`, `.reader-feature`, `.home-bulletin`) with gentle `40ms` stagger across first 4 cards.
  - **Hard Safety Guarantees (R-39, R-40):** Above-the-fold `.home-hero` and hero LCP covers are NEVER wrapped in opacity-0 reveals; `prefers-reduced-motion: reduce` renders immediately at `opacity: 1; transform: none`; a short safety fallback timer ensures no section ever remains hidden during fast scrolling or headless rendering. Zero infinite animations (`animation-iteration-count: infinite` remains forbidden).
- **Tactile Book-Spine Craft & Micro-Feedback:**
  - Inside fixed `overflow: hidden` `2:3` book frames (`.cover-surface`, `.hero-book-frame`, `.spotlight-cover`, `.product-cover`), add a subtle `10px` left-edge pressed book-spine crease via `::after` (`<= 8%` dark/light fold sheen, strictly inside jacket frames and never on `.book-card` or `.home-hero`), paired with `280ms` image settle (`scale(1.028)`) and crisp `border-color: var(--accent-cobalt)` + subtle `translateY(-2px)` cover-frame hover under `@media (hover: hover)` (no floating blur drop shadows on cards, R-12).
  - Sticky `.site-header[data-scrolled="true"]` elevates calmly with `box-shadow: 0 4px 16px rgba(13, 27, 42, 0.06)` once `window.scrollY > 12`.
  - `.desktop-nav a` and `.category-rail a` use a smooth `200ms` `scaleX` ink underline sweep (`transform-origin: left`).
  - Cart badge `.count` runs a 1-shot `260ms` scale pop ONLY when total cart quantity increments (never looping). Progress and rating bars animate `width` smoothly (`360ms`). `.look-inside-modal` and `.support-widget-panel` enter with a crisp `200ms` opacity + `6px` settle.
- **Back-to-Top (`.back-to-top`) & Sticky PDP Buy Bar (`.pdp-sticky-bar`) Collision-Free Stacking:**
  - `.back-to-top`: `44x44px` `#FFFFFF` button (`1px solid #66788F` 4.52:1, `#132B4C` arrow-up icon 14.21:1, overlay shadow `0 6px 18px rgba(13, 27, 42, 0.14)`, hover `#E8F0FA` + `#132B4C`), visible when `scrollY > 520`. Parked at **`right: 16px; bottom: 68px; z-index: 44`** on desktop (directly above bottom-right `Chat CS` at `z-45`, avoiding all left-column collisions) and `right: 16px; bottom: 16px` on `<= 767px` mobile (where `Chat CS` is hidden). When `.pdp-sticky-bar` is visible, shifts upward cleanly (`bottom: 132px` desktop / `bottom: 84px` mobile).
  - `.pdp-sticky-bar`: appears smoothly ONLY when PDP `.purchase-box` scrolls out of viewport (`IntersectionObserver`) AND current format is purchasable; anchored bottom (`z-index: 43`, `#FFFFFF`, `border-top: 1px solid #D5DFEB`, overlay shadow `0 -8px 24px rgba(13, 27, 42, 0.10)`, `padding-right: 140px` on desktop `> 767px` to clear `Chat CS`, safe-area padded on mobile), displaying mini `2:3` cover, truncated title, `tabular-nums` price, and primary Navy `"Tambah ke keranjang"` (`>= 44px` mobile).
- **Flagship Homepage, `/penulis`, `/wishlist` & PDP Reviews:**
  - **Homepage Real-Facts Row (`.home-facts`, never `.trust-strip`):** Quiet flat typographic rule row inside/under `.home-hero` showing verifiable dynamic store facts (`{live.length} judul terkurasi`, `Gratis ongkir mulai Rp250.000`, `COD & Xendit`, `Reader klasik gratis 61 bab`, `WhatsApp CS 0853-4985-1329`) separated cleanly by `#D5DFEB` hairlines (zero boxed icon cards, zero invented numbers, R-05/R-17). Center cover in `.hero-shelf` gets subtle `-10px` editorial shelf stagger on `> 767px`.
  - **Sorotan Penulis (`.featured-authors`) & Upgraded `/penulis`:** Homepage adds a curated horizontal band of real catalog authors with mini `2:3` covers + book counts linking to `/penulis/[author]`. `/penulis` upgrades cards with an A-Z active-letter jump bar (`>=44px` mobile, `#66788F` border, `#132B4C` active), author genre labels, and up to 3 mini `2:3` cover thumbnails per card.
  - **PDP Interactive Reviews:** Rating bars in `.rating-breakdown` become accessible filter buttons (`Semua`, `5★`..`1★`, `aria-pressed`, `#E8F0FA` + `#132B4C` active, `>=44px` mobile) paired with a clean sort selector (`Terbaru` / `Rating tertinggi` / `Rating terendah`) when real reviews exist (honest empty state when 0 reviews).
  - **Wishlist Sharing (`/wishlist`):** Add `"Salin daftar wishlist"` (`formatWishlistShareText`, zero em dashes) and `"Tanya wishlist via WhatsApp"` (`buildWishlistWhatsAppUrl`) alongside `"Pindahkan semua ke keranjang"`.
- **Weight-Aware Realistic Shipping & Admin 1-Click Buyer WA Update:**
  - Display transparent page-derived estimated parcel weight (`Estimasi berat: ±430 g (1 kg)`) and regional delivery tiers (including Jabodetabek Same-Day availability note) on PDP `.shipping-estimate-box`, `/keranjang`, and `/checkout` via `estimateBookWeightGrams`, `estimateCartWeightGrams`, `formatWeight`, and extended `estimateShippingZone` (preserving exact server checkout rates `Rp18.000`/`Rp30.000` & `Rp250.000` free shipping).
  - In Admin Studio `/admin/pesanan`, show a 1-click `"Kirim update via WhatsApp"` button whenever the order has a valid buyer phone (`buildBuyerOrderUpdateWhatsAppUrl`), pre-filling order number, status, courier, tracking number, and live `https://fritzoria-web.vercel.app/lacak` URL (zero em dashes).
- **Security Hardening, Analytics & Hygiene:**
  - `next.config.ts`: `poweredByHeader: false`, `images: { formats: ["image/avif", "image/webp"] }`, `experimental: { turbopackFileSystemCacheForBuild: false, optimizePackageImports: ["lucide-react", "recharts", "date-fns"] }`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `X-DNS-Prefetch-Control: off`, `X-Permitted-Cross-Domain-Policies: none`, immutable static caching for `/covers/:path*` (`max-age=31536000, immutable`) and `/favicon.svg` (`max-age=86400`), plus CSP allowances (`https://va.vercel-scripts.com` in `script-src`, `https://vitals.vercel-insights.com` in `connect-src`) for `<Analytics />` (`@vercel/analytics/next`) mounted in `app/layout.tsx`.
  - Webhook routes (`live-webhook`, `webhook`) return `Cache-Control: no-store` on all responses; byte-exact UTF-8 body caps; Vercel trusted IP header precedence; additive `202612260001_phase5_rls_hygiene.sql` explicit deny policies on `sandbox_payment_events` & `sandbox_stock_holds`; opt-in `lib/notifications/email.ts` (safe no-op without `RESEND_API_KEY`); removal of confirmed-dead Cloudflare/Vinext/Drizzle starter files & deps while keeping `vite` for test suites.

### Deep Navy Editorial Stage, Slideshow, Interactive Carousels, `MOTION 3` & Runtime Optimization (Phase 6)
- **Full-Bleed Deep Navy Hero Slideshow (`.home-hero`, `<HeroSlideshow />` via `embla-carousel-react`):**
  - Solid architectural `#0F2340` deep clothbound navy stage spanning full viewport width (`border-bottom: 1px solid rgba(255, 255, 255, 0.14)`, crisp inset framing rules, **zero CSS `gradient(`** on `.home-hero` or `.spotlight-spread`).
  - **Verified Dark-Navy Hero Contrast Tokens:** `#FFFFFF` headline (15.73:1), `#E8EEF5` body (13.47:1), `#B6C7DC` meta (9.13:1), `#93C5FD` focus ring & active slide progress fill (8.72:1), `#7A98BF` control borders (5.30:1), `#1A345B` inset surfaces/controls w/ `#FFFFFF` ink (12.45:1), inverted primary CTA `#FFFFFF` bg + `#0F2340` ink (15.73:1; hover `#E8F0FA` + `#0D1B2A` 15.14:1).
  - **4 Real-Data Bookstore Slides (powered by `buildHeroShowcaseData(books, vouchers)`):**
    1. *Sorotan Utama* (holds the sole `<h1>` on `/` for `state.banner`, R-39; fast local `/covers/*.webp` eager `fetchPriority="high"` at `opacity: 1` on first paint, never gated on Embla init; desktop `<TiltBook>` cover + real opening excerpt pull-quote + primary `"Lihat katalog"`, `"Intip cuplikan"`, and `"Baca klasik gratis"` actions).
    2. *Kurasi Pilihan Minggu Ini* (`<h2>`; 3 distinct local `/covers/` picks layered cleanly on desktop, 3-col grid on mobile, disjoint from Slide 1 & Band 4 Spotlight).
    3. *Ruang Baca Klasik Gratis* (`<h2>`; *Pride and Prejudice* 61 bab + tactile miniature reading-page card on archival warm paper `#FBF7EF` with `#231D16` ink 15.61:1 and `#132B4C` drop-cap 13.30:1 displaying real Chapter 1 opening lines + `"Mulai baca gratis"`).
    4. *Promo & Gratis Ongkir* (`<h2>`; real active Supabase vouchers from `state.vouchers` with 1-click `"Salin kode"` + gratis ongkir mulai Rp250.000 + real discounted local-cover books).
  - **Accessible Controls (`>= 44x44px` mobile, R-03, R-32, R-39):** `6s` auto-advance pausing on hover/focus-within/drag and disabled completely under `prefers-reduced-motion: reduce`; explicit **Play/Pause** toggle (`aria-pressed`), **Prev/Next** buttons, keyboard arrow support, and 4 clickable **slide progress bars** using finite one-shot CSS `scaleX` transitions (NEVER `animation-iteration-count: infinite`).
- **Tactile Visual Category Cards (`.category-rail`) & Interactive Shelf Carousels (`<BookCarousel />`):**
  - Preserve `.category-rail` and `.category-rail a` selectors while elevating items into crisp `#F3F6FA` visual cards (`border: 1px solid #D5DFEB`, `min-height: 44px`, `#0D1B2A` title 16.05:1 + real live count badge from `getCategorySummaries`, inverting cleanly on hover to `#132B4C` fill with `#FFFFFF` title 14.21:1 and `#E8EEF5` count 12.17:1).
  - Upgrade homepage shelves (*Pilihan minggu ini*, *Baru masuk katalog*, *Fiksi & sastra*) into swipeable/draggable `<BookCarousel />` Embla tracks (`overflow: hidden` inside `.embla__viewport` so zero document horizontal overflow!) with `44x44px` Navy outline Prev/Next controls in `.section-head` and mobile horizontal card peek (`~2.2` cards visible).
- **Full-Bleed Deep Navy Editorial Spotlight Spread (`.spotlight-spread` on `#132B4C`):**
  - Solid `#132B4C` full-bleed editorial break strictly disjoint from Hero slides; verified tokens: `#FFFFFF` headline (14.21:1), `#E8EEF5` pull-quote/body (12.17:1), `#C5D4E6` meta (9.43:1), `#93C5FD` left quote rule & focus ring (7.88:1), `#83A1C7` interactive borders (5.34:1), `#1E3B63` inset outline buttons w/ `#FFFFFF` ink (11.28:1), inverted white primary CTA (`#132B4C` ink 14.21:1).
  - Enlarged `2:3` `<TiltBook>` cover + real opening excerpt italic blockquote from `getBookExcerpt(spotlight)` (zero em dashes) + `"Baca Cuplikan Halaman Pertama"` and `"Lihat buku"`.
- **Interactive 3D Book-Jacket Tilt (`<TiltBook />`), Scroll-Progress Bar (`<ScrollProgress />`) & Interactive Free Reader Preview:**
  - `<TiltBook>`: flat (`rotateX(0) rotateY(0)`) at rest so `getBoundingClientRect()` maintains exact `2:3` ratio; applies subtle `perspective(900px)` `<= ±6deg` tilt + crisp spine light shift ONLY on desktop `pointer: fine` hover, disabled on touch and `prefers-reduced-motion: reduce`.
  - `<ScrollProgress>`: `2px` `#1E4E8C` cobalt progress hairline along bottom edge of `.site-header` on `/` and `/baca/[slug]` driven by a single `passive: true` + `rAF` `transform: scaleX(...)` update.
  - Band 7 `.reader-feature`: Navy-framed dual-column feature with an authentic miniature *Pride and Prejudice* reading-page card featuring an interactive 3-theme preview switch (`Putih` | `Kertas` | `Malam`, `>=44px` mobile) demonstrating all 3 reader palettes live on the homepage.
- **Bundle & Runtime Performance Optimization:**
  - Code-split heavy non-homepage modules via `next/dynamic` in `components/store/storefront.tsx`, `admin.tsx`, and `look-inside.tsx` (`Admin`, `AdminCharts` / `recharts`, `Reader`, `Checkout`, `Account`/`Auth`, `TrackOrder`, `Info`, `LookInsideDialog`), keeping header Cart trigger static so zero CLS.
  - Slide 1 hero covers use `loading="eager" fetchPriority="high"`; Slides 2–4 and below-the-fold carousel covers use `loading="lazy" decoding="async"`.

## Canonical Shared Contracts (UI + Backend Alignment)
- **CSS Custom Properties added:** `--reader-lh-compact: 1.65`, `--reader-lh-normal: 1.95`, `--reader-lh-relaxed: 2.2` (zero new color hues).
- **Canonical Class & Storage Keys:** `.home-hero`, `.hero-slideshow`, `.hero-controls`, `.scroll-progress-bar`, `.book-carousel`, `.tilt-book`, `.home-bulletin` (never `.newsletter`), `.home-facts` (never `.trust-strip`), `.featured-authors`, `.mini-cart-sheet`, `.pair-bundle-bar`, `.pdp-waitlist`, `.pdp-sticky-bar`, `.back-to-top`, `.ebook-catalog-notice`, `.cart-fillers`, `.payment-countdown`, `.reader-focus`, `.social-links-footer`, `.social-links-surface`, `.support-wa-bar`, `.gift-card-box`, `.reading-goal-card`, `.reading-goal-stepper`; localStorage keys `fritzoria-recent-searches`, `fritzoria-reader-prefs-v1`, and `fritzoria-reading-goal-v1`.
- **Canonical `public.store_settings` Keys (zero migration):** `home_banner`, `contact_whatsapp`, `contact_email`, `contact_hours`, `social_instagram`, `social_tiktok`, `social_x`, `social_youtube`, `social_facebook`, `social_threads`.
- **Canonical TypeScript & API Contracts:**
  - `lib/store/types.ts`: `ReaderNote`, `BookWaitlistEntry`, `StoreSettings`, and `State` fields `notes: Record<string, ReaderNote[]>`, `totalPages: Record<string, number>`, and `settings: StoreSettings`.
  - `lib/store/contact.ts`: `DEFAULT_STORE_SETTINGS`, `normalizeWhatsAppNumber`, `formatWhatsAppDisplay`, `sanitizeSocialUrl`, `buildWhatsAppUrl`, `buildGeneralWhatsAppUrl`, `buildBookWhatsAppUrl`, `buildOrderWhatsAppUrl`, `buildCartWhatsAppUrl`, `buildBuyerOrderUpdateWhatsAppUrl`, `formatWishlistShareText`, `buildWishlistWhatsAppUrl`, `getActiveSocialUrls`.
  - `lib/store/gift-note.ts`: `encodeGiftNote`, `parseOrderNote` (strict `<= 300` char budget preserving customer note + gift greeting cleanly).
  - `lib/store/reading-goal.ts`: `computeReadingStats(books, state, ownedSlugs, target, year)`.
  - `lib/store/logic.ts`: `available(b, f)` enforcing `isEbookPurchasable(b)` for `"ebook"`, `isEbookComingSoon(b)`, `estimateBookWeightGrams(book)`, `estimateCartWeightGrams(lines, books)`, `formatWeight(grams)`, `estimateShippingZone(destination, orderSubtotal, weightGrams?)`, and `suggestFreeShippingFillers(books, cart, remaining, limit = 3)`.
  - `lib/store/reading-meta.ts`: `filterCatalogByDuration(books, duration)`, `getCuratedBundleOffer(book, books)`, `buildHeroShowcaseData(books, vouchers)`, and `getCategorySummaries(books, categories)`.
  - `lib/notifications/email.ts`: `isEmailNotificationEnabled()`, `sendTransactionalEmail(...)`, `buildWaitlistConfirmationEmail(...)`, `buildOrderPaidEmail(...)` (safe no-op when `RESEND_API_KEY` is unset).
  - `lib/seo/structured-data.ts`: `SITE_URL`, `NOINDEX_ROOTS`, `buildStoreJsonLd(settings?)` (with `telephone` + `sameAs`), `buildBookJsonLd(book)`, `buildBookBreadcrumbsJsonLd(book)`, and `safeJsonLd(data)`.
  - `lib/supabase/books.ts`: `PUBLIC_BOOK_COLUMNS` (incl. `readable`, excl. `reader_path`) + `fetchPublicBooks(client)` (with pre-migration `42703` fallback).
  - `lib/supabase/store-features.ts` & `lib/supabase/public-settings.ts`: `loadStoreSettings()`, `saveStoreSettings(next)`, `loadPublicStoreSettings()`, `loadRemoteReaderStates()`, `saveRemoteReaderState(...)`, `loadBookWaitlist()`, `subscribeRemoteNewsletter(email)`.
  - `app/api/books/waitlist/route.ts`: rate-limited `POST { email, slug, format?: "fisik" | "ebook" }` (optional non-blocking email hook on `created`) returning `201 { status: "created" }`, `200 { status: "exists" }`, `400`, `404`, `409`, or `429` (`Cache-Control: no-store`).
  - `app/api/orders/track/route.ts`: rate-limited `POST { orderNumber, contact }` (email or last 4 phone digits; uniform `404` on mismatch, 16 KB cap, `Cache-Control: no-store`) returning masked safe tracking fields (`orderNumber`, `status`, `createdAt`, `courier`, `trackingCourier`, `trackingNumber`, `itemCount`, `total`, `hasPhysical`, `history`) with zero PII leak.
