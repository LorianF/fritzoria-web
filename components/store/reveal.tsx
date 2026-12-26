"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function Reveal({
  children,
  className = "",
  stagger = false,
}: {
  children: ReactNode;
  className?: string;
  stagger?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState<"idle" | "hidden" | "visible">("idle");

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const rect = node.getBoundingClientRect();
    // Never hide content already in or above the initial viewport.
    if (rect.top <= window.innerHeight * 0.96) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setStage("hidden");
    });

    let revealed = false;
    const revealNow = () => {
      if (revealed) return;
      revealed = true;
      setStage("visible");
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (
                  entry.isIntersecting ||
                  entry.boundingClientRect.top <= window.innerHeight
                ) {
                  revealNow();
                  observer?.disconnect();
                  break;
                }
              }
            },
            { threshold: 0.05, rootMargin: "0px 0px -16px 0px" },
          )
        : null;

    observer?.observe(node);

    const onScroll = () => {
      const currentTop = node.getBoundingClientRect().top;
      if (currentTop <= window.innerHeight * 0.98) {
        revealNow();
        observer?.disconnect();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Safety fallback so fast programmatic jumps or headless snapshots never stay hidden.
    const fallback = window.setTimeout(revealNow, 2600);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
      window.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-section${stagger ? " reveal-stagger" : ""}${className ? ` ${className}` : ""}`}
      data-reveal={stage === "idle" ? undefined : stage}
    >
      {children}
    </div>
  );
}
