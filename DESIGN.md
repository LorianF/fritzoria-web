# Fritzoria Design Direction

Dial: ENERGY 2 / RHYTHM 3 / MOTION 1

## Design Read
Indonesian independent physical and digital bookstore (`Fritzoria`) for readers of fiction, literature, and non-fiction, set in a warm archival paper-and-ink bookshop language.

## Visual Identity & Decisions (R-31)
- **Palette (R-01, R-29):** Warm uncoated paper canvas (`#FAF7F2`), crisp white book/form cards (`#FFFFFF`), paper recess (`#F2ECE2`), hairline ink rules (`#DDD5C7`), deep charcoal ink (`#1C1917`), readable muted ink (`#57534E`), clothbound forest spine (`#1B4332`) for brand mark, links, and footer, and one restrained rust-bookmark accent (`#9A3412`) reserved for real discounts, low-stock alerts, and active states.
- **Typography (R-06):** Editorial serif (`Georgia, 'Iowan Old Style', Cambria, 'Times New Roman', serif`) for page headings and spotlight titles paired with clean humanist sans (`'Segoe UI', system-ui, -apple-system, sans-serif`) for UI controls, metadata, and prices. No wide-tracked all-caps eyebrow badges above headlines (R-09) and no em dashes in agent-authored copy (R-02).
- **Shape & Elevation (R-11, R-12):** Crisp book-edge corners (`2px` to `4px` radius), flat surfaces grouped by whitespace and hairline dividers instead of nested bordered boxes or heavy drop shadows. Only overlays (search dropdown, dialogs, support panel) carry elevation shadows.
- **Rhythm & Composition (R-05, C-3):** Sections vary visibly across the homepage: open editorial hero with featured titles on warm paper, understated horizontal category index (no numbered `01-08` template boxes), de-duplicated curated shelf, asymmetric single-book editorial spread, new arrivals shelf with distinct books, honest free-reader section pointing to the real *Pride and Prejudice* full-text reader, and fiction shelf. No generic trust-icon strips, no duplicate voucher ribbons, no tacked-on newsletter box, and no decorative arrows on buttons (R-04, R-08).
- **Motion (R-19):** Dial 1 (hover, focus, and press feedback only). No pulsing, floating, or looping animations, and full `prefers-reduced-motion: reduce` support (R-39).
- **Accessibility & Mobile (R-03, R-25, R-32, R-39, R-40):** Every foreground/background pair verified >= 4.5:1 for normal text and >= 3:1 for non-text UI borders/focus rings. Native interactive elements with `cursor: pointer`, visible `:focus-visible` ring, labeled mobile menu button, >= 44px touch targets on narrow viewports, sized media with `fetchPriority="high"` on hero covers, and zero horizontal overflow across phone, tablet, and desktop widths.
