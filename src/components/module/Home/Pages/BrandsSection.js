"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import BrandImage from "@/components/utils/UI/BrandImage";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import { onePerGroup } from "../Services/homePicks";
import { AllTile } from "./CategoriesSection";

const TILE = "aspect-square rounded-[22px] bg-gradient-to-br from-[#F8F9FB] to-[#E9ECF1]";
const COLLAPSED = 6;

export default function BrandsSection() {
  // uniqueBrands is already sorted Apple, Dell, HP first (DashboardContext).
  const { productData, uniqueBrands, isLoading } = useDashboard();
  const [expanded, setExpanded] = useState(false);

  const picks = useMemo(() => onePerGroup(productData, uniqueBrands, "brand", 4).map(({ product }) => ({ product })), [productData, uniqueBrands]);

  if (!uniqueBrands || uniqueBrands.length === 0) return null;

  const canExpand = uniqueBrands.length > COLLAPSED;
  const shown = expanded || !canExpand ? uniqueBrands : uniqueBrands.slice(0, COLLAPSED);

  return (
    <section id="brands" aria-labelledby="brands-heading" className="scroll-mt-24 bg-white px-3 pb-1 pt-5 sm:px-6 sm:py-12 lg:px-16 lg:py-14">
      <div className="mx-auto max-w-[1312px]">
        <h2 id="brands-heading" className="mb-3 font-display text-sm font-bold text-[#111827] sm:mb-6 sm:text-2xl lg:text-[26px]">
          Shop by brand
        </h2>

        <ul id="brand-tiles" className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-7 lg:gap-6">
          {shown.map((brand) => (
            <li key={brand}>
              <Link
                href={`/products?brand=${encodeURIComponent(brand)}`}
                className="group flex flex-col gap-2.5 rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-g500"
              >
                <span className={`${TILE} flex items-center justify-center`}>
                  <span className="flex h-[44%] w-[62%] items-center justify-center">
                    <BrandImage type={brand} className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105" />
                  </span>
                </span>
                <span className="text-center text-[15px] font-medium text-[#111827]">{brand}</span>
              </Link>
            </li>
          ))}
          {canExpand && (
            <li>
              <AllTile
                label={expanded ? "Show less" : "All brands"}
                expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
              />
            </li>
          )}
        </ul>

        <div className="mt-5 sm:mt-10">
          <PopoutProductRow items={picks} isLoading={isLoading && picks.length === 0} label="A pick from each brand" />
        </div>
      </div>
    </section>
  );
}
