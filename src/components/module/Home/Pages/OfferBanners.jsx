"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useDashboard } from "@/components/utils/Context/DashboardContext";

const INTERVAL_MS = 4500;

// Same optimiser-with-fallback approach as the old BannerSlider.
export function BannerImage({ src, alt, priority, sizes = "(min-width: 768px) 46vw, 88vw" }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={1600}
        height={640}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "low"}
        decoding="async"
        className="h-full w-full object-cover"
      />
    );
  }
  return (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority} onError={() => setFailed(true)} className="object-cover" />
  );
}

export const bannerAlt = (b, i) =>
  b.title || b.banner_title || b.banner_name || `GoRevive offer on pre-owned IT hardware – ${i + 1}`;
export const bannerHref = (b) => b.link || b.banner_link || b.url || null;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Offer banners as a row of cards: two fit on desktop and the next one peeks
 * in at the edge. The row moves on by itself every few seconds and loops
 * forever (copies of the banners follow the first set, and the row jumps
 * back by one copy's width when it gets there). It pauses while hovered,
 * focused or touched, and doesn't move at all with "reduce motion" on.
 * People can still swipe or scroll it. No dots or arrows.
 */
export default function OfferBanners({ initialBanners = [] }) {
  const { bannerData, isLoadingBanners } = useDashboard();
  // Server-rendered banners show immediately; live data replaces them.
  const banners = bannerData?.length ? bannerData : initialBanners;
  const loops = banners.length > 1;
  const list = useRef(null);
  const paused = useRef(false);

  useEffect(() => {
    const el = list.current;
    if (!el || !loops || reducedMotion()) return undefined;
    // Width of one full copy of the banners.
    const copyWidth = () => {
      const first = el.children[0];
      const firstCopy = el.children[banners.length];
      return first && firstCopy ? firstCopy.offsetLeft - first.offsetLeft : 0;
    };
    const onScroll = () => {
      const w = copyWidth();
      if (w && el.scrollLeft >= w) el.scrollLeft -= w;
    };
    const tick = () => {
      if (paused.current || document.hidden) return;
      const card = el.children[0];
      if (!card) return;
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      el.scrollBy({ left: card.offsetWidth + gap, behavior: "smooth" });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const timer = setInterval(tick, INTERVAL_MS);
    return () => {
      el.removeEventListener("scroll", onScroll);
      clearInterval(timer);
    };
  }, [loops, banners.length]);

  if (isLoadingBanners && banners.length === 0) {
    return (
      <section id="offers" aria-label="Offers" className="bg-white pt-3 sm:pt-4">
        <div className="flex gap-6 overflow-hidden px-4 sm:px-6 lg:px-16" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[2.5/1] w-[82%] shrink-0 animate-pulse rounded-2xl bg-gray-100 sm:rounded-[22px] md:w-[46%]" />
          ))}
        </div>
      </section>
    );
  }
  if (banners.length === 0) return null;

  const pause = () => { paused.current = true; };
  const resume = () => { paused.current = false; };
  // The copies are only there for the loop: screen readers and Tab skip them.
  // Enough copies that the row can always scroll one full copy further.
  const copies = loops ? 1 + Math.ceil(3 / banners.length) : 1;
  const shown = Array.from({ length: copies }, () => banners).flat();

  return (
    <section
      id="offers"
      aria-label="Offers"
      aria-roledescription="carousel"
      className="scroll-mt-24 bg-white pt-3 sm:pt-4"
      onPointerEnter={pause}
      onPointerLeave={resume}
      onFocus={pause}
      onBlur={resume}
      onTouchStart={pause}
      onTouchEnd={() => setTimeout(resume, 6000)}
    >
      <ul ref={list} className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-hide sm:gap-4 sm:pb-2 sm:scroll-px-6 sm:px-6 md:gap-6 lg:scroll-px-16 lg:px-16">
        {shown.map((b, i) => {
          const copy = i >= banners.length;
          const n = i % banners.length;
          const href = bannerHref(b);
          const img = (
            <span className="relative block aspect-[2.5/1] overflow-hidden rounded-2xl bg-gray-100 sm:rounded-[22px]">
              <BannerImage src={b.bannerUrl} alt={copy ? "" : bannerAlt(b, n)} priority={i === 0} />
            </span>
          );
          return (
            <li key={`${Math.floor(i / banners.length)}-${b.bannerUrl || n}`} aria-hidden={copy || undefined} inert={copy || undefined} className="w-[82%] shrink-0 snap-start md:w-[46%]">
              {href ? <a href={href} className="block rounded-2xl sm:rounded-[22px]">{img}</a> : img}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
