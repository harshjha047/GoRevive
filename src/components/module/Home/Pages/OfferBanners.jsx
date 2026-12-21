"use client";

import { useState } from "react";
import Image from "next/image";
import { useDashboard } from "@/components/utils/Context/DashboardContext";

// Same optimiser-with-fallback approach as the old BannerSlider.
function BannerImage({ src, alt, priority }) {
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
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(min-width: 768px) 46vw, 88vw"
      priority={priority}
      onError={() => setFailed(true)}
      className="object-cover"
    />
  );
}

/**
 * Offer banners as a row of cards: two fit on desktop and the next one peeks
 * in at the edge, so it is clear the row scrolls (swipe, trackpad, or Tab /
 * arrow keys). No dots or arrows.
 */
export default function OfferBanners({ initialBanners = [] }) {
  const { bannerData, isLoadingBanners } = useDashboard();
  // Server-rendered banners show immediately; live data replaces them.
  const banners = bannerData?.length ? bannerData : initialBanners;

  if (isLoadingBanners && banners.length === 0) {
    return (
      <section id="offers" aria-label="Offers" className="bg-white pt-3 sm:py-8">
        <div className="flex gap-6 overflow-hidden px-4 sm:px-6 lg:px-16" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[2.5/1] w-[82%] shrink-0 animate-pulse rounded-2xl bg-gray-100 sm:rounded-[22px] md:w-[46%]" />
          ))}
        </div>
      </section>
    );
  }
  if (banners.length === 0) return null;

  return (
    <section id="offers" aria-label="Offers" className="scroll-mt-24 bg-white pt-3 sm:py-8 lg:py-10">
      <ul className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-hide sm:gap-4 sm:pb-2 sm:scroll-px-6 sm:px-6 md:gap-6 lg:scroll-px-16 lg:px-16">
        {banners.map((b, i) => {
          const alt = b.title || b.banner_title || b.banner_name || `GoRevive offer on pre-owned IT hardware – ${i + 1}`;
          return (
            <li key={b.bannerUrl || i} className="w-[82%] shrink-0 snap-start md:w-[46%]">
              <span className="relative block aspect-[2.5/1] overflow-hidden rounded-2xl bg-gray-100 sm:rounded-[22px]">
                <BannerImage src={b.bannerUrl} alt={alt} priority={i === 0} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
