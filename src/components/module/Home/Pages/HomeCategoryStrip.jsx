"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useDashboard } from "@/components/utils/Context/DashboardContext";
import { CategoryStrip } from "@/components/module/Products/Components/CategoryStrip";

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
  const { productData, uniqueCategories } = useDashboard();

  // Same tile data the products page builds: one photo per category.
  const categories = useMemo(
    () =>
      uniqueCategories.map((name) => ({
        name,
        image: productData.find((p) => p.category === name && p.image)?.image || null,
      })),
    [uniqueCategories, productData]
  );

  const onPick = useCallback(
    (category) => router.push(category ? `/products?category=${encodeURIComponent(category)}` : "/products"),
    [router]
  );

  if (categories.length === 0) return null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-16">
      <CategoryStrip categories={categories} active={NONE_SELECTED} onPick={onPick} />
    </div>
  );
}
