"use client";

import { useCallback, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { isRealPhoto } from "@/lib/site";
import { CategoryStrip, CategoryStripSkeleton } from "@/components/module/Products/Components/CategoryStrip";

// No tile is "selected" on the homepage. CategoryStrip marks "All" as active
// when `active` is empty, so pass a value that matches no category.
const NONE_SELECTED = ["__home__"];

/**
 * The products page's CategoryStrip, reused on the homepage. Picking a tile
 * opens /products with that category filter (the same ?category= URL the
 * products page itself writes), and "All" opens the full catalogue.
 */
export default function HomeCategoryStrip() {
  const router = useRouter();
  const { productData, uniqueCategories, isLoading } = useDashboard();

  // Same tile data the products page builds: one photo per category.
  const categories = useMemo(
    () =>
      uniqueCategories.map((name) => ({
        name,
        image: productData.find((p) => p.category === name && isRealPhoto(p.image))?.image || null,
      })),
    [uniqueCategories, productData]
  );

  // Fetch the products page ahead of time, so tapping a category opens it at once.
  useEffect(() => { router.prefetch("/products"); }, [router]);

  const onPick = useCallback(
    (category) => router.push(category ? `/products?category=${encodeURIComponent(category)}` : "/products"),
    [router]
  );

  if (categories.length === 0 && !isLoading) return null;

  return (
    // Phones: no card frame around the strip, so it sits flush under the header.
    <div className="mx-auto max-w-[1440px] pt-1 sm:px-6 sm:pt-4 lg:px-16 max-sm:[&>nav]:mb-0 max-sm:[&>nav]:rounded-none max-sm:[&>nav]:border-0 max-sm:[&>nav]:shadow-none">
      {categories.length === 0 ? <CategoryStripSkeleton /> : <CategoryStrip categories={categories} active={NONE_SELECTED} onPick={onPick} />}
    </div>
  );
}
