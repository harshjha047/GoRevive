"use client";

import { useMemo } from 'react';
import { useDashboard } from '@/components/utils/Context/DashboardContext';
import { ListingCard } from '@/components/module/Products/Components/ListingCard';
import { suggestedProducts } from '@/components/module/Home/Services/homePicks';

/** A few good products to look at from an empty cart, instead of a blank page. */
export default function PopularProducts() {
    const { productData } = useDashboard(true);
    const items = useMemo(() => suggestedProducts(productData, 4), [productData]);
    if (items.length === 0) return null;
    return (
        <section aria-labelledby="popular-heading" className="mt-12 w-full max-w-[1000px] text-left">
            <h2 id="popular-heading" className="mb-3 text-lg font-bold text-[#0B2136]">Popular right now</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
                {items.map((p) => <ListingCard key={p.id} product={p} />)}
            </div>
        </section>
    );
}
