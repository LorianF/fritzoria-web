"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Book, Format } from "@/lib/store/types";
import { Card } from "./shared";

export function BookCarousel({
  title,
  subtitle,
  books,
  href,
  format = "fisik",
}: {
  title: string;
  subtitle?: string;
  books: Book[];
  href?: string;
  format?: Format;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    dragFree: true,
    containScroll: "trimSnaps",
  });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(books.length > 2);

  const syncButtons = useCallback(() => {
    if (!emblaApi) return;
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const init = window.setTimeout(syncButtons, 0);
    emblaApi.on("select", syncButtons);
    emblaApi.on("reInit", syncButtons);
    return () => {
      window.clearTimeout(init);
      emblaApi.off("select", syncButtons);
      emblaApi.off("reInit", syncButtons);
    };
  }, [emblaApi, syncButtons]);

  if (!books.length) return null;

  return (
    <section className="collection book-carousel" aria-label={title}>
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="section-sub">{subtitle}</p>}
        </div>
        <div className="carousel-head-controls">
          <div className="carousel-nav-group" role="group" aria-label={`Geser rak ${title}`}>
            <button
              type="button"
              className="carousel-nav-btn"
              aria-label={`Geser ${title} ke kiri`}
              disabled={!canPrev}
              onClick={() => emblaApi?.scrollPrev()}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="carousel-nav-btn"
              aria-label={`Geser ${title} ke kanan`}
              disabled={!canNext}
              onClick={() => emblaApi?.scrollNext()}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
          {href && (
            <Link href={href} className="text-link">
              Lihat semua
            </Link>
          )}
        </div>
      </div>

      <div className="embla__viewport" ref={emblaRef}>
        <div className="book-carousel-track">
          {books.map((book) => (
            <div className="book-carousel-slide" key={book.slug}>
              <Card book={book} format={format} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
