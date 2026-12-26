import type { Book, State } from "./types";

export const READING_GOAL_STORAGE_KEY = "fritzoria-reading-goal-v1";
export const DEFAULT_READING_GOAL = 12;
export const PRIDE_CLASSIC_SLUG = "pride-and-prejudice";
export const PRIDE_TOTAL_PAGES = 321;

export type ReadingActivityItem = {
  slug: string;
  title: string;
  author: string;
  currentPage: number;
  totalPages: number | null;
  percent: number | null;
  completed: boolean;
  bookmarksCount: number;
  notesCount: number;
};

export type ReadingStats = {
  year: number;
  target: number;
  completedCount: number;
  inProgressCount: number;
  percentOfGoal: number;
  totalBookmarks: number;
  totalNotes: number;
  estimatedMinutesRead: number;
  items: ReadingActivityItem[];
  recentItem: ReadingActivityItem | null;
};

export function clampReadingGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_READING_GOAL;
  return Math.max(1, Math.min(200, Math.round(value)));
}

export function computeReadingStats(
  books: Book[],
  state: Pick<State, "session" | "progress" | "bookmarks" | "notes" | "totalPages">,
  ownedSlugs: string[],
  target = DEFAULT_READING_GOAL,
  year = new Date().getFullYear(),
): ReadingStats {
  const safeTarget = clampReadingGoal(target);
  const scopePrefix = `${state.session || "guest"}:`;

  const slugSet = new Set<string>([PRIDE_CLASSIC_SLUG, ...ownedSlugs]);
  for (const map of [state.progress, state.bookmarks, state.notes, state.totalPages]) {
    for (const fullKey of Object.keys(map || {})) {
      if (fullKey.startsWith(scopePrefix)) {
        const slug = fullKey.slice(scopePrefix.length);
        if (slug) slugSet.add(slug);
      }
    }
  }

  const items: ReadingActivityItem[] = [];
  let completedCount = 0;
  let inProgressCount = 0;
  let totalBookmarks = 0;
  let totalNotes = 0;
  let estimatedMinutesRead = 0;

  for (const slug of slugSet) {
    const key = `${scopePrefix}${slug}`;
    const rawPage = state.progress?.[key];
    const hasProgress = typeof rawPage === "number" && rawPage > 0;
    const bookmarksCount = (state.bookmarks?.[key] || []).length;
    const notesCount = (state.notes?.[key] || []).length;
    const storedTotal = state.totalPages?.[key];
    const totalPages =
      typeof storedTotal === "number" && storedTotal >= 1
        ? storedTotal
        : slug === PRIDE_CLASSIC_SLUG
          ? PRIDE_TOTAL_PAGES
          : null;
    const currentPage = typeof rawPage === "number" && rawPage >= 0 ? rawPage : 0;

    totalBookmarks += bookmarksCount;
    totalNotes += notesCount;

    const engaged = hasProgress || bookmarksCount > 0 || notesCount > 0;
    if (!engaged) continue;

    const completed = Boolean(totalPages && currentPage >= totalPages - 1);
    const percent = totalPages
      ? Math.min(100, Math.round(((currentPage + 1) / totalPages) * 100))
      : null;

    if (completed) completedCount += 1;
    else inProgressCount += 1;

    estimatedMinutesRead += (currentPage + 1) * 2;

    const found = books.find((b) => b.slug === slug);
    items.push({
      slug,
      title:
        slug === PRIDE_CLASSIC_SLUG
          ? "Pride and Prejudice"
          : found?.title || slug,
      author:
        slug === PRIDE_CLASSIC_SLUG
          ? "Jane Austen"
          : found?.author || "Fritzoria",
      currentPage,
      totalPages,
      percent,
      completed,
      bookmarksCount,
      notesCount,
    });
  }

  items.sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return (b.percent ?? 0) - (a.percent ?? 0) || b.currentPage - a.currentPage;
  });

  const percentOfGoal = Math.min(
    100,
    Math.round((completedCount / safeTarget) * 100),
  );

  return {
    year,
    target: safeTarget,
    completedCount,
    inProgressCount,
    percentOfGoal,
    totalBookmarks,
    totalNotes,
    estimatedMinutesRead,
    items,
    recentItem: items[0] || null,
  };
}
