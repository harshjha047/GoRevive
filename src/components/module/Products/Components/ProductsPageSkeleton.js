"use client";

import { useEffect, useState } from 'react';
import { Sk } from '@/components/utils/UI/Skeleton';
import { markEntrancePlayed, wantsEntrance, wasEntrancePlayed } from '@/lib/searchTransition';
import { CategoryStripSkeleton } from './CategoryStrip';
import { ProductRowSkeleton, ProductSkeleton } from './ProductSkeleton';
import { ENTRANCE_KEYFRAMES } from './SearchEntrance';

const FilterGroup = () => (
    <div className="px-5 py-4 border-t border-[#EEF2EF] flex flex-col gap-3">
        <Sk className="h-3 w-16" />
        {[120, 150, 140, 160].map((w) => (
            <div key={w} className="flex items-center gap-3"><Sk className="h-4 w-4 rounded" /><Sk className="h-3" style={{ width: w }} /><span className="flex-1" /><Sk className="h-3 w-4" /></div>
        ))}
    </div>
);

/**
 * /products while it loads: the same layout as the real page (category strip,
 * offers, filters, toolbar, products), so it swaps in without anything moving.
 * Opened from the header search, it is what drops in from under the header.
 */
export function ProductsPageSkeleton() {
    const [dropIn] = useState(() => typeof window !== 'undefined' && wantsEntrance() && !wasEntrancePlayed());
    useEffect(() => { if (dropIn) markEntrancePlayed(); }, [dropIn]);

    return (
        <div role="status" aria-label="Loading products" className={`min-h-screen bg-white ${dropIn ? 'gr-drop-in' : ''}`}>
            {dropIn && <style>{ENTRANCE_KEYFRAMES}</style>}
            <div className="mx-auto max-w-[1440px] px-4 sm:px-5 pt-4 pb-24 lg:pb-14">
                <CategoryStripSkeleton />
                <div className="mb-4 p-2.5 border border-[#E3EBE6] rounded-[14px] flex gap-3 overflow-hidden">
                    <Sk className="basis-full lg:basis-[calc((100%-12px)/2)] shrink-0 aspect-[20/9] lg:aspect-auto lg:h-[220px] min-[1440px]:h-[253px] rounded-[10px]" />
                    <Sk className="hidden lg:block basis-[calc((100%-12px)/2)] shrink-0 lg:h-[220px] min-[1440px]:h-[253px] rounded-[10px]" />
                </div>
                <div className="flex gap-5 items-start">
                    <div className="hidden lg:block w-[264px] shrink-0 rounded-[14px] border border-[#E3EBE6] overflow-hidden">
                        <div className="px-5 py-4"><Sk className="h-4 w-16" /></div>
                        <FilterGroup /><FilterGroup /><FilterGroup />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-3.5">
                        <div className="h-[58px] px-3 border border-[#E3EBE6] rounded-[14px] flex items-center gap-3">
                            <Sk className="h-4 w-24" /><span className="flex-1" /><Sk className="hidden lg:block h-9 w-44 rounded-full" /><Sk className="hidden lg:block h-9 w-20 rounded-full" />
                        </div>
                        <div className="hidden lg:flex flex-col border border-[#E3EBE6] rounded-[14px] overflow-hidden">
                            {[0, 1, 2].map((i) => <ProductRowSkeleton key={i} />)}
                        </div>
                        <div className="grid grid-cols-2 max-[359px]:grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 lg:hidden">
                            {[...Array(6)].map((_, i) => <ProductSkeleton key={i} />)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
