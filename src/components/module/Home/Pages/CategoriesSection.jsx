"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import SmartImage from "@/components/utils/UI/SmartImage";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import { categoryImage, onePerGroup } from "../Services/homePicks";

const TILE = "aspect-square rounded-[22px] bg-gradient-to-br from-[#F8F9FB] to-[#E9ECF1]";
const MAX_TILES = 6;

export function AllTile({ href, label, onClick, expanded }) {
  const inner = (
    <>
      <span className={`${TILE} flex w-full items-center justify-center`}>
        <svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          {expanded ? (
            <path d="M6 15l6-6 6 6" />
          ) : (
            <>
              <rect x="4" y="4" width="6" height="6" rx="1.5" />
              <rect x="14" y="4" width="6" height="6" rx="1.5" />
              <rect x="4" y="14" width="6" height="6" rx="1.5" />
              <rect x="14" y="14" width="6" height="6" rx="1.5" />
            </>
          )}
        </svg>
      </span>
      <span className="text-center text-[15px] font-medium text-[#111827]">{label}</span>
    </>
  );
  // w-full: a <button> does not stretch to its grid cell by default.
  const className = "group flex w-full flex-col gap-2.5 rounded-[22px] text-left outline-none focus-visible:ring-2 focus-visible:ring-g500";
  return onClick ? (
    <button type="button" onClick={onClick} aria-expanded={expanded} className={className}>
      {inner}
    </button>
  ) : (
    <Link href={href} className={className}>
      {inner}
    </Link>
  );
}

export default function CategoriesSection() {
  const { productData, uniqueCategories, isLoading } = useDashboard();

  const tiles = useMemo(
    () => uniqueCategories.slice(0, MAX_TILES).map((c) => ({ name: c, image: categoryImage(productData, c) })),
    [productData, uniqueCategories]
  );
  const picks = useMemo(
    () => onePerGroup(productData, uniqueCategories, "category", 4).map(({ key, product }) => ({ product, tag: key })),
    [productData, uniqueCategories]
  );

  if (!isLoading && tiles.length === 0) return null;

  return (
    <section id="categories" aria-labelledby="categories-heading" className="scroll-mt-24 bg-white px-3 pb-1 pt-5 sm:px-6 sm:py-12 lg:px-16 lg:py-14">
      <div className="mx-auto max-w-[1312px]">
        <h2 id="categories-heading" className="mb-3 font-display text-sm font-bold text-[#111827] sm:mb-6 sm:text-2xl lg:text-[26px]">
          Shop by category
        </h2>

        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-7 lg:gap-6">
          {(isLoading && tiles.length === 0 ? Array.from({ length: 6 }, () => null) : tiles).map((tile, i) =>
            tile ? (
              <li key={tile.name}>
                <Link
                  href={`/products?category=${encodeURIComponent(tile.name)}`}
                  className="group flex flex-col gap-2.5 rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-g500"
                >
                  <span className={`${TILE} relative flex items-center justify-center overflow-hidden`}>
                    {tile.image ? (
                      <span className="relative block h-[68%] w-[68%]">
                        <SmartImage src={tile.image} alt="" fill sizes="(min-width: 1024px) 120px, 25vw" className="object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105" />
                      </span>
                    ) : null}
                  </span>
                  <span className="text-center text-[15px] font-medium text-[#111827]">{tile.name}</span>
                </Link>
              </li>
            ) : (
              <li key={i} aria-hidden="true">
                <span className={`${TILE} block animate-pulse`} />
              </li>
            )
          )}
          <li>
            <AllTile href="/products" label="All products" />
          </li>
        </ul>

        <div className="mt-5 sm:mt-10">
          <PopoutProductRow items={picks} isLoading={isLoading && picks.length === 0} label="A pick from each category" />
        </div>
      </div>
    </section>
  );
}
