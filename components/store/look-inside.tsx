"use client";
import dynamic from "next/dynamic";
import type { Book } from "@/lib/store/types";
import { useStore } from "./provider";

const LookInsideDialog = dynamic(
  () => import("./look-inside-dialog").then((m) => m.LookInsideDialog),
  { ssr: false },
);

export function LookInsideModal({
  book,
  open,
  onClose,
}: {
  book: Book | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!open || !book) return null;
  return <LookInsideDialog key={book.slug} book={book} onClose={onClose} />;
}

export function LookInsideHost() {
  const { previewBook, closePreview } = useStore();
  return (
    <LookInsideModal
      book={previewBook}
      open={Boolean(previewBook)}
      onClose={closePreview}
    />
  );
}
