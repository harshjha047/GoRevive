"use client";

import { useMemo } from "react";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import SectionHeader from "../Components/SectionHeader";
import { suggestedProducts } from "../Services/homePicks";

export default function SuggestedSection() {
  // Reuses the catalogue already loaded for the page instead of a second request.
  const { productData, isLoading } = useDashboard();
  const items = useMemo(() => suggestedProducts(productData, 4).map((product) => ({ product })), [productData]);

  if (!isLoading && items.length === 0) return null;

  return (
    <section id="suggested" aria-labelledby="suggested-heading" className="scroll-mt-24 bg-white px-3 pt-5 sm:px-6 sm:pt-8 lg:px-16">
      <div className="mx-auto max-w-[1312px]">
        <SectionHeader
          id="suggested-heading"
          title="Suggested for you"
          sub="Hand-picked laptops in top condition"
          href="/products"
          className="mb-1.5 sm:mb-1"
        />
        <PopoutProductRow items={items} isLoading={isLoading && items.length === 0} />
      </div>
    </section>
  );
}
