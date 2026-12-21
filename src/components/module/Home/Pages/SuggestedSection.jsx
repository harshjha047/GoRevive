"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import { topProducts } from "../Services/homePicks";

export default function SuggestedSection() {
  // Reuses the catalogue already loaded for the page instead of a second request.
  const { productData, isLoading } = useDashboard();
  const items = useMemo(() => topProducts(productData, 4).map((product) => ({ product })), [productData]);

  if (!isLoading && items.length === 0) return null;

  return (
    <section id="suggested" aria-labelledby="suggested-heading" className="scroll-mt-24 bg-white px-3 pb-1 pt-5 sm:px-6 sm:py-12 lg:px-16 lg:py-14">
      <div className="mx-auto max-w-[1312px]">
        <div className="mb-1.5 flex items-center justify-between sm:mb-7">
          <h2 id="suggested-heading" className="font-display text-sm font-bold text-[#111827] sm:text-2xl lg:text-[26px]">
            Suggested for you
          </h2>
          <Link href="/products" className="flex items-center gap-1.5 text-sm font-semibold text-g600 hover:text-g500 sm:text-[15px]">
            View all <span aria-hidden="true">→</span>
          </Link>
        </div>
        <PopoutProductRow items={items} isLoading={isLoading && items.length === 0} />
      </div>
    </section>
  );
}
