"use client";

import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, domMax, m } from 'motion/react';
import { ProductRowSkeleton, ProductSkeleton } from './ProductSkeleton';
import { ListingCard, ListingRow } from './ListingCard';

// While filtering or typing a search: products that stop matching fade and
// shrink away, the ones that stay glide to their new place, and new matches
// rise in one after another. Only position and opacity animate, so it stays
// smooth on cheap phones; "reduce motion" turns it off (MotionConfig below).
const EASE = [0.2, 0.7, 0.2, 1];
const itemMotion = (i) => ({
    layout: true,
    initial: { opacity: 0, y: 14, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, scale: 0.95, transition: { duration: 0.15, ease: 'easeIn' } },
    transition: { duration: 0.32, ease: EASE, delay: Math.min(i % ITEMS_PER_PAGE, 8) * 0.03, layout: { duration: 0.3, ease: EASE } },
});

const ITEMS_PER_PAGE = 12;
// Phones 2 across, tablets 3, desktop as many 232px+ columns as fit.
const GRID = 'grid grid-cols-2 max-[359px]:grid-cols-1 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(232px,1fr))] gap-2.5 sm:gap-3 lg:gap-4';

export const ProductGrid = ({ products, loading, clearAllFilters, view = 'grid', suggestions = [], failed = false, onRetry }) => {
    const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
    const [shownFor, setShownFor] = useState(products);
    const observerTarget = useRef(null);

    // Reset to the first 12 items whenever the filter/sort results change
    // (done during render, which avoids an extra re-render from an effect).
    if (shownFor !== products) {
        setShownFor(products);
        setVisibleCount(ITEMS_PER_PAGE);
    }

    // Infinite scroll: load 12 more before the user reaches the end.
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && visibleCount < products.length) {
                    setVisibleCount((prev) => prev + ITEMS_PER_PAGE);
                }
            },
            { rootMargin: '400px 0px' }
        );
        const target = observerTarget.current;
        if (target) observer.observe(target);
        return () => observer.disconnect();
    }, [visibleCount, products.length]);

    if (loading) {
        const isListView = view === 'list';
        return (
            <div role="status" aria-label="Loading products" className="flex flex-col">
                {isListView && (
                    <div className="hidden lg:flex flex-col bg-white border border-[#E3EBE6] rounded-[14px] overflow-hidden">
                        {[...Array(4)].map((_, i) => <ProductRowSkeleton key={i} />)}
                    </div>
                )}
                <div className={isListView ? `${GRID} lg:hidden` : GRID}>
                    {[...Array(8)].map((_, index) => <ProductSkeleton key={index} />)}
                </div>
            </div>
        );
    }

    if (products.length === 0 && failed) {
        return (
            <div role="alert" className="flex flex-col items-center text-center py-16 px-5 bg-white border border-dashed border-[#F3D5CC] rounded-2xl">
                <span className="w-14 h-14 rounded-[14px] bg-[#FFF4EE] flex items-center justify-center mb-3.5 text-[#9A3412]">
                    <svg aria-hidden="true" className="w-[26px] h-[26px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0" /><circle cx="12" cy="19" r="1" /><path d="M3 3l18 18" /></svg>
                </span>
                <h3 className="text-lg font-extrabold text-[#0A1A0E] mb-1">Couldn&apos;t load products</h3>
                <p className="text-sm text-[#4A6355] mb-[18px]">Check your internet connection. We&apos;ll keep trying in the background.</p>
                {onRetry && <button type="button" onClick={onRetry} className="h-10 px-5 rounded-full bg-[#0A1F14] text-white font-bold hover:bg-[#1B5E3B] transition-colors">Try again</button>}
            </div>
        );
    }

    if (products.length === 0) {
        return (
            <div className="flex flex-col items-center text-center py-16 px-5 bg-white border border-dashed border-[#D6E2DB] rounded-2xl">
                <span className="w-14 h-14 rounded-[14px] bg-[#F0FAF5] flex items-center justify-center mb-3.5 text-[#1B5E3B]">
                    <svg aria-hidden="true" className="w-[26px] h-[26px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m13.5 8.5-5 5M8.5 8.5l5 5" /><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                </span>
                <h3 className="text-lg font-extrabold text-[#0A1A0E] mb-1">No devices match these filters</h3>
                <p className="text-sm text-[#4A6355] mb-[18px]">{suggestions.length ? 'Remove one to see more. The number shows what you\u2019d get back.' : 'Try removing a filter or searching a different model.'}</p>
                {suggestions.length > 0 && (
                    <div className="w-full max-w-[360px] flex flex-col gap-2 mb-[18px]">
                        {suggestions.map((sg) => (
                            <button key={sg.key} type="button" onClick={sg.onClick}
                                className="h-11 px-3.5 rounded-xl border border-[#E3EBE6] bg-white flex items-center justify-between text-[14px] text-[#0A1A0E] hover:border-[#1B5E3B]">
                                <span className="truncate">Remove &ldquo;{sg.label}&rdquo;</span>
                                <span className="shrink-0 font-bold text-[#1B5E3B]">+{sg.count} model{sg.count === 1 ? '' : 's'}</span>
                            </button>
                        ))}
                    </div>
                )}
                <button onClick={clearAllFilters} className="h-10 px-5 rounded-full bg-[#0A1F14] text-white font-bold hover:bg-[#1B5E3B] transition-colors">Clear all filters</button>
            </div>
        );
    }

    const visibleProducts = products.slice(0, visibleCount);
    const hasMore = visibleCount < products.length;
    // List view (the default) is desktop-only; phones always get the 2-up grid.
    const isList = view === 'list';

    return (
        <LazyMotion features={domMax} strict>
        <MotionConfig reducedMotion="user">
        <div className="flex flex-col gap-3.5">
            <div className={isList ? 'hidden lg:flex flex-col bg-white border border-[#E3EBE6] rounded-[14px] overflow-hidden' : 'hidden'}>
                {/* initial={false}: no animation on first load, so the page paints at once. */}
                <AnimatePresence mode="popLayout" initial={false}>
                    {isList && visibleProducts.map((p, i) => (
                        <m.div key={p.id} {...itemMotion(i)} className="border-b border-[#EEF2EF] last:border-b-0 bg-white">
                            <ListingRow product={p} priority={i < 2} />
                        </m.div>
                    ))}
                </AnimatePresence>
            </div>
            <div className={isList ? `${GRID} lg:hidden` : GRID}>
                <AnimatePresence mode="popLayout" initial={false}>
                    {visibleProducts.map((p, i) => (
                        // The first row is above the fold: load those images eagerly for a faster LCP.
                        <m.div key={p.id} {...itemMotion(i)} className="flex">
                            <ListingCard product={p} priority={i < 4} />
                        </m.div>
                    ))}
                </AnimatePresence>
            </div>

            {hasMore ? (
                <div ref={observerTarget} className="flex justify-center items-center gap-2.5 py-[18px] text-[13px] text-[#4A6355]">
                    <span className="w-[18px] h-[18px] rounded-full border-[2.5px] border-[#CFE3D7] border-t-[#1B5E3B] animate-spin" />
                    Loading more models…
                </div>
            ) : products.length > ITEMS_PER_PAGE && (
                <div className="flex items-center gap-3 pt-2.5 pb-1 text-[12.5px] text-[#7A8F82]">
                    <span className="flex-1 h-px bg-[#E3EBE6]" />You&apos;ve seen all {products.length} models<span className="flex-1 h-px bg-[#E3EBE6]" />
                </div>
            )}
        </div>
        </MotionConfig>
        </LazyMotion>
    );
};
