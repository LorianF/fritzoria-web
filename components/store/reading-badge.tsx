"use client";
import { useState } from "react";
import { BookOpen, Clock } from "lucide-react";
import type { Book } from "@/lib/store/types";
import {
  getCompletionDays,
  getReadingEstimate,
} from "@/lib/store/reading-meta";

const DAILY_PACES = [
  [15, "15 mnt/hari"],
  [30, "30 mnt/hari"],
  [60, "1 jam/hari"],
] as const;

export function ReadingBadge({
  book,
  compact = false,
  interactive = false,
}: {
  book: Pick<Book, "pages" | "category">;
  compact?: boolean;
  interactive?: boolean;
}) {
  const [dailyMinutes, setDailyMinutes] = useState<15 | 30 | 60>(30);
  const estimate = getReadingEstimate(book);

  if (compact) {
    return (
      <div
        className="reading-badge-compact"
        aria-label={`Estimasi baca ${estimate.hoursText}, ketebalan ${estimate.thicknessLabel}`}
      >
        <Clock size={12} aria-hidden="true" />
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

  const days = getCompletionDays(estimate.minutes, dailyMinutes);

  return (
    <div
      className="reading-badge"
      aria-label={`Estimasi waktu baca ${estimate.hoursText} dan ketebalan ${estimate.thicknessLabel}`}
    >
      <div className="reading-badge-row">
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
      {interactive && (
        <div className="reading-pace-row" aria-label="Kalkulator target baca harian">
          <span className="reading-pace-label">
            Target selesai: <strong>±{days} hari</strong>
          </span>
          <div className="reading-pace-pills" role="group" aria-label="Pilih durasi baca harian">
            {DAILY_PACES.map(([mins, label]) => (
              <button
                key={mins}
                type="button"
                className={`reading-pace-pill${dailyMinutes === mins ? " active" : ""}`}
                aria-pressed={dailyMinutes === mins}
                onClick={() => setDailyMinutes(mins)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
