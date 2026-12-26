"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { CompactProductCard, CompactProductCardSkeleton, PopoutProductCard, PopoutProductCardSkeleton, ROW_PRICE_NOTE } from "../Components/PopoutProductCard";
import SectionHeader from "../Components/SectionHeader";
import { feedProducts, onePerGroup, suggestedProducts } from "../Services/homePicks";
import { BannerImage, bannerAlt, bannerHref } from "./OfferBanners";

// 12 = 3 rows on desktop (4 across) and 4 rows on phones (3 across).
const PAGE = 12;
// One offer banner after the 8th product (the page's 5th–6th row of products,
// counting the rows above), then after every 20 more.
const FIRST_BANNER = 8;
const BANNER_EVERY = 20;

/**
 * "Products you may like": an endless feed at the bottom of the homepage.
 * Starts with 3 rows; "Show more products" adds 3 more each time. One offer
 * banner from the top carousel appears every 5–6 rows, a different one each
 * time. When every product has been shown, the list starts again from the
 * first one, so "Show more" never runs dry.
 */
export default function FeedSection() {
  const { productData, uniqueCategories, uniqueBrands, bannerData, isLoading } = useDashboard();
  const [count, setCount] = useState(PAGE);
  const [loadedBefore, setLoadedBefore] = useState(PAGE);

  const list = useMemo(() => {
    // Products the sections above already show go to the end of the feed.
    const above = [
      ...suggestedProducts(productData, 4),
      ...onePerGroup(productData, uniqueCategories, "category", 4).map((x) => x.product),
      ...onePerGroup(productData, uniqueBrands, "brand", 4).map((x) => x.product),
    ].map((p) => p.id);
    return feedProducts(productData, above);
  }, [productData, uniqueCategories, uniqueBrands]);

  const banners = bannerData || [];

  if (isLoading) {
    // Same boxes as the real feed, so nothing jumps when it arrives.
    return (
      <section aria-label="Loading products you may like" className="bg-white px-3 pt-5 sm:px-6 sm:pt-6 lg:px-16">
        <div className="mx-auto max-w-[1312px]">
          <span aria-hidden="true" className="gr-sk mb-2 block h-4 w-44 sm:h-6 sm:w-64" />
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 lg:gap-6">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={i === 3 ? "hidden lg:block" : undefined}>
                <div className="sm:hidden"><CompactProductCardSkeleton /></div>
                <div className="hidden sm:block"><PopoutProductCardSkeleton /></div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (list.length === 0) return null;

  const cells = [];
  let bannerNo = 0;
  for (let i = 0; i < count; i++) {
    if (banners.length && i > 0 && (i === FIRST_BANNER || (i > FIRST_BANNER && (i - FIRST_BANNER) % BANNER_EVERY === 0))) {
      const b = banners[bannerNo % banners.length];
      const href = bannerHref(b);
      const img = (
        <span className="relative block aspect-[2.7/1] overflow-hidden rounded-2xl bg-gray-100 sm:aspect-auto sm:h-[300px] sm:rounded-[22px] lg:h-[400px]">
          <BannerImage src={b.bannerUrl} alt={bannerAlt(b, bannerNo)} sizes="(min-width: 1440px) 1312px, 94vw" />
        </span>
      );
      cells.push(
        <div key={`banner-${i}`} className="col-span-full my-1 sm:my-2">
          {href ? <a href={href} className="block rounded-2xl sm:rounded-[22px]">{img}</a> : img}
        </div>
      );
      bannerNo += 1;
    }
    const product = list[i % list.length];
    const round = Math.floor(i / list.length);
    const isNew = i >= loadedBefore;
    cells.push(
      <div
        key={`${round}-${product.id}`}
        className={isNew ? "motion-safe:animate-[grFeedIn_.45s_cubic-bezier(.2,.7,.2,1)_both]" : undefined}
        style={isNew ? { animationDelay: `${Math.min(i - loadedBefore, 11) * 40}ms` } : undefined}
      >
        <div className="sm:hidden">
          <CompactProductCard product={product} />
        </div>
        <div className="hidden sm:block">
          <PopoutProductCard product={product} />
        </div>
      </div>
    );
  }

  return (
    <section id="you-may-like" aria-labelledby="feed-heading" className="scroll-mt-24 bg-white px-3 pt-5 sm:px-6 sm:pt-6 lg:px-16">
      <style>{"@keyframes grFeedIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}"}</style>
      <div className="mx-auto max-w-[1312px]">
        <SectionHeader id="feed-heading" title="Products you may like" href="/products" className="mb-1.5 sm:mb-1" />
        {/* grid-flow-dense: on phones (3 across) a product fills the gap a banner leaves. */}
        <div className="grid grid-flow-dense grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 lg:gap-6">{cells}</div>
        <p className="mt-1.5 text-[10.5px] text-gray-500 sm:hidden">{ROW_PRICE_NOTE}</p>
        <div className="flex justify-center pt-4 sm:pt-8">
          <button
            type="button"
            onClick={() => {
              setLoadedBefore(count);
              setCount((c) => c + PAGE);
            }}
            className="flex h-[46px] items-center gap-2 rounded-full border-[1.5px] border-g600 bg-white px-6 text-[14px] font-bold text-g600 transition-colors hover:bg-g050 sm:h-[52px] sm:px-8 sm:text-[15px]"
          >
            Show more products
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
