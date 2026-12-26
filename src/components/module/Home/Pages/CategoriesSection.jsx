"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import SectionHeader from "../Components/SectionHeader";
import { onePerGroup } from "../Services/homePicks";

const TILE = "rounded-[18px] bg-gradient-to-br from-[#F8F9FB] to-[#E9ECF1]";

/** "All brands" / "All products" tile: dashed outline with the grid icon. */
export function AllTile({ href, label, className = "" }) {
  return (
    <Link
      href={href}
      className={`group flex w-full flex-col gap-1.5 rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-g500 sm:gap-2 ${className}`}
    >
      <span className="flex h-16 w-full items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-[#CFD6CF] transition-colors group-hover:border-g500 sm:h-[104px] sm:rounded-[18px]">
        <svg aria-hidden="true" className="h-[22px] w-[22px] sm:h-7 sm:w-7" viewBox="0 0 24 24" fill="none" stroke="#1B5E3B" strokeWidth="1.8">
          <rect x="4" y="4" width="6" height="6" rx="1.5" />
          <rect x="14" y="4" width="6" height="6" rx="1.5" />
          <rect x="4" y="14" width="6" height="6" rx="1.5" />
          <rect x="14" y="14" width="6" height="6" rx="1.5" />
        </svg>
      </span>
      <span className="text-center text-[11.5px] font-semibold text-g600 sm:text-[14px]">{label}</span>
    </Link>
  );
}

export { TILE };

/**
 * "A pick from each category": one product per category. The category tiles
 * that used to sit above it are gone: the strip at the top of the page already
 * lists every category.
 */
export default function CategoriesSection() {
  const { productData, uniqueCategories, isLoading } = useDashboard();

  const picks = useMemo(
    () => onePerGroup(productData, uniqueCategories, "category", 4).map(({ key, product }) => ({ product, tag: key })),
    [productData, uniqueCategories]
  );

  if (!isLoading && picks.length === 0) return null;

  return (
    <section id="categories" aria-labelledby="categories-heading" className="scroll-mt-24 bg-white px-3 pt-5 sm:px-6 sm:pt-6 lg:px-16">
      <div className="mx-auto max-w-[1312px]">
        <SectionHeader id="categories-heading" title="A pick from each category" href="/products" linkLabel="All categories" className="mb-1.5 sm:mb-1" />
        <PopoutProductRow items={picks} isLoading={isLoading && picks.length === 0} />
      </div>
    </section>
  );
}
