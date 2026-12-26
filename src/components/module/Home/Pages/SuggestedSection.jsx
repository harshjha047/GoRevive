"use client";

import { useMemo } from "react";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { PopoutProductRow } from "../Components/PopoutProductCard";
import SectionHeader from "../Components/SectionHeader";
import { suggestedProducts } from "../Services/homePicks";

export default function SuggestedSection() {
  // Reuses the catalogue already loaded for the page instead of a second request.
  const { productData, isLoading, loadFailed, retry } = useDashboard();
  const items = useMemo(() => suggestedProducts(productData, 4).map((product) => ({ product })), [productData]);

  if (!isLoading && productData.length === 0 && loadFailed) {
    return (
      <section aria-label="Couldn't load products" className="bg-white px-3 pt-5 sm:px-6 sm:pt-8 lg:px-16">
        <div role="alert" className="mx-auto flex max-w-[1312px] flex-col items-center gap-2 rounded-2xl border border-dashed border-[#F3D5CC] px-5 py-10 text-center">
          <h2 className="font-display text-lg font-bold text-[#111827]">Couldn&apos;t load products</h2>
          <p className="text-sm text-gray-500">Check your internet connection. We&apos;ll keep trying in the background.</p>
          <button type="button" onClick={retry} className="mt-2 h-10 rounded-full bg-[#111827] px-5 text-sm font-bold text-white hover:bg-g600">Try again</button>
        </div>
      </section>
    );
  }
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
