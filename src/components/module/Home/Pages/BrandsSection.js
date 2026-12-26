"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import BrandImage from "@/components/utils/UI/BrandImage";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import SectionHeader from "../Components/SectionHeader";
import { onePerGroup } from "../Services/homePicks";
import { AllTile, TILE } from "./CategoriesSection";

// Desktop shows this many brands in one line, then the "All brands" tile.
const DESKTOP_COUNT = 6;

/**
 * "Shop by brand" + "A pick from each brand".
 * Phones: one row of small tiles you swipe sideways, ending with "All brands"
 * (no lone tile on a row of its own). Desktop: one line of short tiles.
 */
export default function BrandsSection() {
  // uniqueBrands is already sorted Apple, Dell, HP first (DashboardContext).
  const { productData, uniqueBrands, isLoading } = useDashboard();
  const picks = useMemo(
    () => onePerGroup(productData, uniqueBrands, "brand", 4).map(({ key, product }) => ({ product, tag: key })),
    [productData, uniqueBrands]
  );

  if (!uniqueBrands || uniqueBrands.length === 0) return null;

  const tile = (brand, extra = "") => (
    <li key={brand} className={extra}>
      <Link
        href={`/products?brand=${encodeURIComponent(brand)}`}
        className="group flex flex-col gap-1.5 rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-g500 sm:gap-2"
      >
        <span className={`${TILE} flex h-16 items-center justify-center rounded-[14px] sm:h-[104px] sm:rounded-[18px]`}>
          <span className="flex h-[40%] w-[62%] items-center justify-center">
            <BrandImage type={brand} className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105" />
          </span>
        </span>
        <span className="truncate text-center text-[11.5px] font-medium text-[#111827] sm:text-[14px]">{brand}</span>
      </Link>
    </li>
  );

  return (
    <section id="brands" aria-labelledby="brands-heading" className="scroll-mt-24 bg-white pt-5 sm:px-6 sm:pt-8 lg:px-16">
      <div className="mx-auto max-w-[1312px]">
        <SectionHeader id="brands-heading" title="Shop by brand" href="/products" linkLabel="All brands" className="mb-2 px-3 sm:mb-4 sm:px-0" />

        {/* Phones: sideways-swiping row */}
        <ul className="flex snap-x gap-2 overflow-x-auto scroll-px-3 px-3 pb-1 scrollbar-hide sm:hidden">
          {uniqueBrands.map((b) => tile(b, "w-[76px] shrink-0 snap-start"))}
          <li className="w-[76px] shrink-0 snap-start">
            <AllTile href="/products" label="All brands" />
          </li>
        </ul>
        {uniqueBrands.length > 4 && <p className="mt-1 px-3 text-[10.5px] text-gray-400 sm:hidden">Swipe for more →</p>}

        {/* Tablet and desktop: one line */}
        <ul className="hidden grid-cols-4 gap-5 sm:grid lg:grid-cols-7">
          {uniqueBrands.slice(0, DESKTOP_COUNT).map((b, i) => tile(b, i >= 3 ? "sm:max-lg:hidden" : ""))}
          <li>
            <AllTile href="/products" label="All brands" />
          </li>
        </ul>
      </div>

      <div className="mx-auto max-w-[1312px] px-3 pt-5 sm:px-0 sm:pt-6">
        <SectionHeader title="A pick from each brand" href="/products" linkLabel="All brands" className="mb-1.5 sm:mb-1" />
        <PopoutProductRow items={picks} isLoading={isLoading && picks.length === 0} />
      </div>
    </section>
  );
}
