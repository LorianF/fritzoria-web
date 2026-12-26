"use client";
import { useRef, type ReactNode } from "react";

export function TiltBook({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<number | null>(null);

  const canTilt = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt()) return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateY = Math.max(-6, Math.min(6, px * 11));
    const rotateX = Math.max(-6, Math.min(6, -py * 11));

    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => {
      node.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
      node.style.setProperty("--tilt-sheen-x", `${Math.round((px + 0.5) * 100)}%`);
      frameRef.current = null;
    });
  };

  const handleLeave = () => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    const node = ref.current;
    if (!node) return;
    node.style.transform = "";
    node.style.removeProperty("--tilt-sheen-x");
  };

  return (
    <div
      ref={ref}
      className={`tilt-book${className ? ` ${className}` : ""}`}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {children}
    </div>
  );
}
