import catalog from "./catalog.json";
import { isVoucherAvailable } from "./logic";
import type { Book, BookExcerpt, ReadingMoodId, Voucher } from "./types";

export type ReadingMoodMeta = {
  id: ReadingMoodId;
  label: string;
  tagline: string;
  description: string;
};

export type ThicknessTier = "tipis" | "sedang" | "tebal" | "maraton";

export type ReadingEstimate = {
  pages: number;
  minutes: number;
  hoursText: string;
  shortDuration: string;
  thicknessTier: ThicknessTier;
  thicknessLabel: string;
  spineBars: 1 | 2 | 3 | 4;
};

export const READING_MOODS: ReadingMoodMeta[] = [
  {
    id: "akhir-pekan",
    label: "Bacaan Ringan Akhir Pekan",
    tagline: "Mengalir santai bersama secangkir teh sore",
    description:
      "Pilihan cerita hangat, komik favorit, dan buku pengetahuan ringkas yang nikmat dituntaskan di sela akhir pekan.",
  },
  {
    id: "kontemplatif",
    label: "Refleksi & Kontemplasi",
    tagline: "Membaca pelan untuk menimbang makna hidup",
    description:
      "Filsafat praktis, pengembangan diri, dan renungan spiritual yang mengajak pembaca berhenti sejenak dan meresapi isi.",
  },
  {
    id: "reflektif",
    label: "Fiksi Mendalam",
    tagline: "Emosi yang tinggal lama setelah halaman terakhir",
    description:
      "Novel sastra dan drama kemanusiaan berlapis yang memotret keluarga, sejarah, ingatan, dan keberanian manusia.",
  },
  {
    id: "malam-hujan",
    label: "Teman Malam Hujan",
    tagline: "Misteri tenang, rahasia, dan atmosfer pekat",
    description:
      "Kisah dengan teka-teki psikologis, ketegangan sunyi, atau dongeng gelap yang paling cocok dibaca saat malam larut.",
  },
  {
    id: "eksplorasi",
    label: "Wawasan & Eksplorasi",
    tagline: "Memperluas peta pikiran dan keterampilan",
    description:
      "Sejarah peradaban, perilaku finansial, dan pemrograman untuk rasa ingin tahu yang terus menyala.",
  },
];

const VALID_MOODS = new Set<ReadingMoodId>(READING_MOODS.map((m) => m.id));

const DEFAULT_PAGES_BY_CATEGORY: Record<string, number> = {
  Anak: 32,
  "Komik & Manga": 192,
  "Novel Indonesia": 320,
  Sastra: 280,
  "Pengembangan Diri": 264,
  Bisnis: 256,
  Agama: 260,
  Teknologi: 280,
  "Sejarah & Filsafat": 320,
};

const CURATED_BY_SLUG = new Map<string, Book>(
  (catalog as Book[]).map((book) => [book.slug, book]),
);

export function getBookPages(book: Pick<Book, "pages" | "category">): number {
  if (typeof book.pages === "number" && Number.isFinite(book.pages) && book.pages > 0) {
    return Math.max(1, Math.round(book.pages));
  }
  return DEFAULT_PAGES_BY_CATEGORY[book.category] ?? 256;
}

function minutesPerPageForCategory(category: string): number {
  if (category === "Komik & Manga" || category === "Anak") return 1.0; // ~60 pages/hr
  if (category === "Novel Indonesia" || category === "Sastra") return 60 / 45; // ~45 pages/hr
  return 60 / 34; // ~34 pages/hr for non-fiction, tech, philosophy, religion, business
}

export function getReadingEstimate(
  book: Pick<Book, "pages" | "category">,
): ReadingEstimate {
  const pages = getBookPages(book);
  const minutes = Math.max(15, Math.round(pages * minutesPerPageForCategory(book.category)));

  let hoursText: string;
  if (minutes < 60) {
    hoursText = `±${minutes} mnt`;
  } else {
    let hours = Math.floor(minutes / 60);
    let rem = Math.round((minutes % 60) / 5) * 5;
    if (rem === 60) {
      hours += 1;
      rem = 0;
    }
    hoursText = rem > 0 ? `±${hours} jam ${rem} mnt` : `±${hours} jam`;
  }

  const shortDuration =
    minutes < 60
      ? `±${minutes} mnt baca`
      : `±${Math.max(1, Math.round(minutes / 60))} jam baca`;

  let thicknessTier: ThicknessTier;
  let thicknessLabel: string;
  let spineBars: 1 | 2 | 3 | 4;

  if (pages <= 180) {
    thicknessTier = "tipis";
    thicknessLabel = "Tipis & Ringkas";
    spineBars = 1;
  } else if (pages <= 320) {
    thicknessTier = "sedang";
    thicknessLabel = "Sedang & Pas";
    spineBars = 2;
  } else if (pages <= 480) {
    thicknessTier = "tebal";
    thicknessLabel = "Tebal & Imersif";
    spineBars = 3;
  } else {
    thicknessTier = "maraton";
    thicknessLabel = "Edisi Maraton";
    spineBars = 4;
  }

  return {
    pages,
    minutes,
    hoursText,
    shortDuration,
    thicknessTier,
    thicknessLabel,
    spineBars,
  };
}

export function getBookMoods(
  book: Pick<Book, "moods" | "category" | "title" | "summary">,
): ReadingMoodId[] {
  if (Array.isArray(book.moods) && book.moods.length > 0) {
    const valid = [...new Set(book.moods.filter((m) => VALID_MOODS.has(m)))];
    if (valid.length > 0) return valid;
  }

  const text = `${book.title} ${book.summary}`.toLowerCase();
  switch (book.category) {
    case "Anak":
      return ["akhir-pekan", "eksplorasi"];
    case "Komik & Manga":
      return ["akhir-pekan", "malam-hujan"];
    case "Novel Indonesia":
    case "Sastra":
      if (/(misteri|tewas|alibi|labyrinth|kubur|gelap|pencabut|mati|rahasi)/.test(text)) {
        return ["malam-hujan", "reflektif"];
      }
      return ["reflektif", "akhir-pekan"];
    case "Sejarah & Filsafat":
      return ["kontemplatif", "eksplorasi"];
    case "Agama":
    case "Pengembangan Diri":
      return ["kontemplatif", "akhir-pekan"];
    case "Bisnis":
    case "Teknologi":
      return ["eksplorasi", "kontemplatif"];
    default:
      return ["akhir-pekan"];
  }
}

function sanitizeExcerpt(excerpt: BookExcerpt): BookExcerpt {
  return {
    chapterLabel: (excerpt.chapterLabel || "Bab Pertama").replace(/\s*\u2014\s*/g, ": "),
    pages: excerpt.pages.map((page) => page.replace(/\s*\u2014\s*/g, ", ")),
  };
}

export function getBookExcerpt(book: Book): BookExcerpt {
  if (
    book.firstPageExcerpt &&
    Array.isArray(book.firstPageExcerpt.pages) &&
    book.firstPageExcerpt.pages.length > 0
  ) {
    return sanitizeExcerpt(book.firstPageExcerpt);
  }

  const curated = CURATED_BY_SLUG.get(book.slug);
  if (
    curated?.firstPageExcerpt &&
    Array.isArray(curated.firstPageExcerpt.pages) &&
    curated.firstPageExcerpt.pages.length > 0
  ) {
    return sanitizeExcerpt(curated.firstPageExcerpt);
  }

  const isEnglish = book.language === "Inggris";
  if (isEnglish) {
    return {
      chapterLabel: "Opening Pages: Chapter One",
      pages: [
        `Every book begins with a quiet threshold between what we already assume and what we are willing to examine anew. In ${book.title}, ${book.author} opens with an invitation to slow down and pay attention to the small patterns shaping our choices.`,
        `${book.summary}\n\nAcross these opening pages, the voice remains direct, attentive, and unhurried, offering room for reflection before the deeper chapters unfold.`,
      ],
    };
  }

  return {
    chapterLabel: "Cuplikan Pembuka: Bab Pertama",
    pages: [
      `Setiap bacaan yang baik dimulai dari keheningan kecil sebelum halaman pertama dibalik. Dalam ${book.title}, ${book.author} mengajak pembaca menjejakkan kaki pada persoalan yang dekat dengan keseharian sekaligus menggugah rasa ingin tahu.`,
      `${book.summary}\n\nNada penuturan pada lembar-lembar awal ini terasa jernih dan tertata, memberi ruang bagi pembaca untuk mengenal suara penulis sebelum memasuki bagian-bagian inti.`,
    ],
  };
}

export function mergeCuratedMetadata(book: Book): Book {
  const curated = CURATED_BY_SLUG.get(book.slug);
  if (!curated) return book;

  const language =
    !book.language || book.language === "Belum terverifikasi"
      ? curated.language
      : book.language;

  return {
    ...book,
    language,
    isbn: book.isbn || curated.isbn,
    publisher: book.publisher || curated.publisher,
    pages: book.pages ?? curated.pages,
    year: book.year || curated.year,
    moods:
      Array.isArray(book.moods) && book.moods.length > 0
        ? book.moods
        : curated.moods,
    firstPageExcerpt:
      book.firstPageExcerpt?.pages?.length
        ? book.firstPageExcerpt
        : curated.firstPageExcerpt,
  };
}

export function mergeCuratedCatalog(books: Book[]): Book[] {
  return books.map(mergeCuratedMetadata);
}

export function getCompletionDays(
  minutes: number,
  dailyMinutes: 15 | 30 | 60 = 30,
): number {
  return Math.max(1, Math.ceil(Math.max(15, minutes) / dailyMinutes));
}

export function recommendBooksByMood(
  books: Book[],
  mood: ReadingMoodId | "all" = "all",
  duration: "all" | "quick" | "deep" = "all",
  limit = 6,
): Book[] {
  const safeLimit = Math.max(1, Math.min(24, Math.floor(limit) || 6));
  const candidates = books.filter((book) => {
    if (book.hidden) return false;
    if (mood !== "all") {
      const moods = getBookMoods(book);
      if (!moods.includes(mood)) return false;
    }
    if (duration !== "all") {
      const { minutes } = getReadingEstimate(book);
      if (duration === "quick" && minutes > 210) return false;
      if (duration === "deep" && minutes <= 210) return false;
    }
    return true;
  });

  const ranked = [...candidates].sort((a, b) => {
    if (mood !== "all") {
      const aPrimary = getBookMoods(a)[0] === mood ? 1 : 0;
      const bPrimary = getBookMoods(b)[0] === mood ? 1 : 0;
      if (bPrimary !== aPrimary) return bPrimary - aPrimary;
    }
    // In general curation (duration === "all"), prioritize full-length books ahead of ultra-short flashcards
    if (duration === "all") {
      const aSubstantial = getBookPages(a) >= 100 ? 1 : 0;
      const bSubstantial = getBookPages(b) >= 100 ? 1 : 0;
      if (bSubstantial !== aSubstantial) return bSubstantial - aSubstantial;
    }
    const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    if (featDiff !== 0) return featDiff;
    const stockDiff = Number(b.stock > 0) - Number(a.stock > 0);
    if (stockDiff !== 0) return stockDiff;
    return a.added - b.added;
  });

  const pickDiverse = (pool: Book[], count: number): Book[] => {
    const buckets = new Map<string, Book[]>();
    for (const book of pool) {
      const list = buckets.get(book.category) || [];
      list.push(book);
      buckets.set(book.category, list);
    }
    const picked: Book[] = [];
    const queues = [...buckets.values()];
    while (picked.length < count && queues.some((q) => q.length > 0)) {
      for (const q of queues) {
        if (picked.length >= count) break;
        const next = q.shift();
        if (next) picked.push(next);
      }
    }
    return picked;
  };

  if (duration === "all") {
    const substantial = ranked.filter((b) => getBookPages(b) >= 100);
    const shortBooks = ranked.filter((b) => getBookPages(b) < 100);
    const first = pickDiverse(substantial, safeLimit);
    if (first.length >= safeLimit) return first;
    return [...first, ...pickDiverse(shortBooks, safeLimit - first.length)];
  }
  return pickDiverse(ranked, safeLimit);
}

export function getPairedBooks(
  book: Book,
  allBooks: Book[],
  limit = 4,
): Book[] {
  const safeLimit = Math.max(1, Math.min(8, limit));
  const targetMoods = new Set(getBookMoods(book));
  const primaryMood = getBookMoods(book)[0];
  const scored = allBooks
    .filter((candidate) => !candidate.hidden && candidate.slug !== book.slug)
    .map((candidate) => {
      const cMoods = getBookMoods(candidate);
      const overlap = cMoods.filter((m) => targetMoods.has(m)).length;
      const samePrimary = cMoods[0] === primaryMood ? 1 : 0;
      const crossGenreBonus = candidate.category !== book.category ? 2 : 0;
      const crossAuthorBonus = candidate.author !== book.author ? 1 : 0;
      const score =
        overlap * 4 +
        samePrimary * 2 +
        crossGenreBonus +
        crossAuthorBonus +
        (candidate.featured ? 1 : 0) +
        (getBookPages(candidate) >= 100 ? 1 : 0);
      return { candidate, overlap, score };
    })
    .filter((entry) => entry.overlap > 0)
    .sort((a, b) => b.score - a.score || a.candidate.title.localeCompare(b.candidate.title, "id"));

  const picks: Book[] = [];
  const usedAuthors = new Set<string>([book.author]);
  for (const entry of scored) {
    if (picks.length >= safeLimit) break;
    if (usedAuthors.has(entry.candidate.author)) continue;
    usedAuthors.add(entry.candidate.author);
    picks.push(entry.candidate);
  }
  if (picks.length < safeLimit) {
    for (const entry of scored) {
      if (picks.length >= safeLimit) break;
      if (picks.some((p) => p.slug === entry.candidate.slug)) continue;
      picks.push(entry.candidate);
    }
  }
  return picks;
}

export function filterCatalogByDuration(
  books: Book[],
  duration: "all" | "quick" | "deep",
): Book[] {
  if (duration === "all") return books;
  return books.filter((book) => {
    const minutes = getReadingEstimate(book).minutes;
    return duration === "quick" ? minutes <= 210 : minutes > 210;
  });
}

export function getCuratedBundleOffer(
  book: Book,
  books: Book[],
): { partner: Book; combinedPrice: number; qualifiesFreeShipping: boolean } | null {
  if (book.hidden || book.preorder || book.stock <= 0) return null;
  const partners = getPairedBooks(book, books, 8).filter(
    (candidate) => !candidate.hidden && !candidate.preorder && candidate.stock > 0,
  );
  const partner = partners[0];
  if (!partner) return null;
  const combinedPrice = book.price + partner.price;
  return {
    partner,
    combinedPrice,
    qualifiesFreeShipping: combinedPrice >= 250000,
  };
}

export type CategorySummary = {
  name: string;
  count: number;
  sampleCover: string;
  sampleTitle: string;
};

export type HeroShowcaseData = {
  leadBook: Book | null;
  leadQuote: string;
  curatedTrio: Book[];
  spotlightBook: Book | null;
  spotlightQuote: string;
  freeClassic: Book | null;
  freeClassicExcerpt: BookExcerpt;
  activeVouchers: Voucher[];
  discountedBooks: Book[];
};

export const FREE_CLASSIC_EXCERPT: BookExcerpt = {
  chapterLabel: "Chapter I",
  pages: [
    "It is a truth universally acknowledged, that a single man in possession of a good fortune must be in want of a wife.\n\nHowever little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.",
  ],
};

function sanitizeQuote(raw: string, maxLen = 210): string {
  const cleaned = raw
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:\s]+$/, "")}...`;
}

function openingQuoteFor(book: Book | null): string {
  if (!book) return "";
  const excerpt = getBookExcerpt(book);
  const firstParagraph = excerpt.pages[0]?.split(/\n\s*\n/)[0] || book.summary || "";
  return sanitizeQuote(firstParagraph);
}

export function buildHeroShowcaseData(
  books: Book[],
  vouchers: Voucher[] = [],
): HeroShowcaseData {
  const live = books.filter((book) => !book.hidden);
  const isLocalCover = (book: Book) => book.cover.startsWith("/covers/");
  const isReadyPhysical = (book: Book) => !book.preorder && book.stock > 0;

  const rankedForHero = [...live].sort((a, b) => {
    const aLocal = isLocalCover(a) ? 1 : 0;
    const bLocal = isLocalCover(b) ? 1 : 0;
    if (aLocal !== bLocal) return bLocal - aLocal;
    const aFeat = a.featured ? 1 : 0;
    const bFeat = b.featured ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;
    const aReady = isReadyPhysical(a) ? 1 : 0;
    const bReady = isReadyPhysical(b) ? 1 : 0;
    if (aReady !== bReady) return bReady - aReady;
    const aExcerpt = a.firstPageExcerpt?.pages?.length ? 1 : 0;
    const bExcerpt = b.firstPageExcerpt?.pages?.length ? 1 : 0;
    if (aExcerpt !== bExcerpt) return bExcerpt - aExcerpt;
    return b.added - a.added;
  });

  const leadBook = rankedForHero[0] || null;
  const heroUsed = new Set<string>(leadBook ? [leadBook.slug] : []);

  const curatedTrio: Book[] = [];
  const usedTrioAuthors = new Set<string>(leadBook ? [leadBook.author] : []);
  for (const candidate of rankedForHero) {
    if (curatedTrio.length >= 3) break;
    if (heroUsed.has(candidate.slug) || candidate.slug === "pride-and-prejudice") continue;
    if (usedTrioAuthors.has(candidate.author)) continue;
    curatedTrio.push(candidate);
    heroUsed.add(candidate.slug);
    usedTrioAuthors.add(candidate.author);
  }
  for (const candidate of rankedForHero) {
    if (curatedTrio.length >= 3) break;
    if (heroUsed.has(candidate.slug)) continue;
    curatedTrio.push(candidate);
    heroUsed.add(candidate.slug);
  }

  const spotlightBook =
    rankedForHero.find(
      (candidate) =>
        !heroUsed.has(candidate.slug) &&
        candidate.slug !== "pride-and-prejudice" &&
        isReadyPhysical(candidate),
    ) ||
    rankedForHero.find((candidate) => !heroUsed.has(candidate.slug)) ||
    null;

  const freeClassic =
    live.find((book) => book.slug === "pride-and-prejudice") || null;

  const activeVouchers = vouchers.filter((voucher) => isVoucherAvailable(voucher));

  const discountedCandidates = [...live].filter(
    (book) =>
      isReadyPhysical(book) &&
      book.originalPrice > book.price &&
      book.price > 0,
  );
  const discountedBooks = [
    ...discountedCandidates.filter(
      (book) => !spotlightBook || book.slug !== spotlightBook.slug,
    ),
    ...discountedCandidates.filter(
      (book) => spotlightBook && book.slug === spotlightBook.slug,
    ),
  ]
    .sort((a, b) => {
      const aNotSpot = !spotlightBook || a.slug !== spotlightBook.slug ? 1 : 0;
      const bNotSpot = !spotlightBook || b.slug !== spotlightBook.slug ? 1 : 0;
      if (aNotSpot !== bNotSpot) return bNotSpot - aNotSpot;
      const aLocal = isLocalCover(a) ? 1 : 0;
      const bLocal = isLocalCover(b) ? 1 : 0;
      if (aLocal !== bLocal) return bLocal - aLocal;
      const aPct = (a.originalPrice - a.price) / a.originalPrice;
      const bPct = (b.originalPrice - b.price) / b.originalPrice;
      if (Math.abs(bPct - aPct) > 0.001) return bPct - aPct;
      return b.added - a.added;
    })
    .slice(0, 3);

  return {
    leadBook,
    leadQuote: openingQuoteFor(leadBook),
    curatedTrio,
    spotlightBook,
    spotlightQuote: openingQuoteFor(spotlightBook),
    freeClassic,
    freeClassicExcerpt: freeClassic ? getBookExcerpt(freeClassic) : FREE_CLASSIC_EXCERPT,
    activeVouchers,
    discountedBooks,
  };
}

export function getCategorySummaries(
  books: Book[],
  categories?: string[],
): CategorySummary[] {
  const live = books.filter((book) => !book.hidden);
  const grouped = new Map<string, Book[]>();
  for (const book of live) {
    const list = grouped.get(book.category) || [];
    list.push(book);
    grouped.set(book.category, list);
  }

  const orderedNames =
    categories && categories.length > 0
      ? categories.filter((name) => (grouped.get(name)?.length || 0) > 0)
      : [...grouped.keys()].sort(
          (a, b) =>
            (grouped.get(b)?.length || 0) - (grouped.get(a)?.length || 0) ||
            a.localeCompare(b, "id"),
        );

  return orderedNames.map((name) => {
    const list = grouped.get(name) || [];
    const sample =
      list.find((book) => book.cover.startsWith("/covers/") && book.featured) ||
      list.find((book) => book.cover.startsWith("/covers/")) ||
      list[0];
    return {
      name,
      count: list.length,
      sampleCover: sample?.cover || "",
      sampleTitle: sample?.title || name,
    };
  });
}
