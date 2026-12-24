"use client";
import { BookOpen, Clock } from "lucide-react";
import type { Book } from "@/lib/store/types";
import { getReadingEstimate } from "@/lib/store/reading-meta";

export function ReadingBadge({
  book,
  compact = false,
}: {
  book: Pick<Book, "pages" | "category">;
  compact?: boolean;
}) {
  const estimate = getReadingEstimate(book);

  if (compact) {
    return (
      <div
        className="reading-badge-compact"
        aria-label={`Estimasi baca ${estimate.hoursText}, ketebalan ${estimate.thicknessLabel}`}
      >
        <Clock size={13} aria-hidden="true" />
        <span>{estimate.shortDuration}</span>
        <span className="spine-meter" aria-hidden="true">
          {[1, 2, 3, 4].map((bar) => (
            <span
              key={bar}
              className={bar <= estimate.spineBars ? "filled" : ""}
            />
          ))}
        </span>
        <span>{estimate.pages} hlm</span>
      </div>
    );
  }

  return (
    <div
      className="reading-badge"
      aria-label={`Estimasi waktu baca ${estimate.hoursText} dan ketebalan ${estimate.thicknessLabel}`}
    >
      <span className="reading-badge-stat">
        <Clock size={15} aria-hidden="true" />
        <span>
          Estimasi baca: <strong>{estimate.hoursText}</strong>
        </span>
      </span>
      <span className="reading-badge-sep" aria-hidden="true">
        |
      </span>
      <span className="reading-badge-stat">
        <BookOpen size={15} aria-hidden="true" />
        <span className="spine-meter" aria-hidden="true">
          {[1, 2, 3, 4].map((bar) => (
            <span
              key={bar}
              className={bar <= estimate.spineBars ? "filled" : ""}
            />
          ))}
        </span>
        <span>
          <strong>{estimate.thicknessLabel}</strong> · {estimate.pages} halaman
        </span>
      </span>
    </div>
  );
}
