import catalog from "./catalog.json";
import type { Book, BookExcerpt, ReadingMoodId } from "./types";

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

export function getBookExcerpt(book: Book): BookExcerpt {
  if (
    book.firstPageExcerpt &&
    Array.isArray(book.firstPageExcerpt.pages) &&
    book.firstPageExcerpt.pages.length > 0
  ) {
    return {
      chapterLabel: book.firstPageExcerpt.chapterLabel || "Bab Pertama",
      pages: book.firstPageExcerpt.pages,
    };
  }

  const curated = CURATED_BY_SLUG.get(book.slug);
  if (
    curated?.firstPageExcerpt &&
    Array.isArray(curated.firstPageExcerpt.pages) &&
    curated.firstPageExcerpt.pages.length > 0
  ) {
    return {
      chapterLabel: curated.firstPageExcerpt.chapterLabel || "Bab Pertama",
      pages: curated.firstPageExcerpt.pages,
    };
  }

  const isEnglish = book.language === "Inggris";
  if (isEnglish) {
    return {
      chapterLabel: "Opening Pages — Chapter One",
      pages: [
        `Every book begins with a quiet threshold between what we already assume and what we are willing to examine anew. In ${book.title}, ${book.author} opens with an invitation to slow down and pay attention to the small patterns shaping our choices.`,
        `${book.summary}\n\nAcross these opening pages, the voice remains direct, attentive, and unhurried—offering room for reflection before the deeper chapters unfold.`,
      ],
    };
  }

  return {
    chapterLabel: "Cuplikan Pembuka — Bab Pertama",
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

  return [...candidates]
    .sort((a, b) => {
      if (mood !== "all") {
        const aPrimary = getBookMoods(a)[0] === mood ? 1 : 0;
        const bPrimary = getBookMoods(b)[0] === mood ? 1 : 0;
        if (bPrimary !== aPrimary) return bPrimary - aPrimary;
      }
      const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      if (featDiff !== 0) return featDiff;
      const stockDiff = Number(b.stock > 0) - Number(a.stock > 0);
      if (stockDiff !== 0) return stockDiff;
      return a.added - b.added;
    })
    .slice(0, safeLimit);
}
