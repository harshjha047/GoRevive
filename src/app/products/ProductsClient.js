"use client";

import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useSearchTracking } from '@/lib/searchTracking';
import { FilterSidebar } from '@/components/module/Products/Components/FilterSidebar';
import { ProductToolbar } from '@/components/module/Products/Components/ProductToolbar';
import { SearchPicks } from '@/components/module/Products/Components/SearchPicks';
import { splitPicks, alternatives } from '@/lib/searchPicks';
import { WorkloadHint } from '@/components/module/Products/Components/WorkloadHint';
import { ProductGrid } from '@/components/module/Products/Components/ProductGrid';
import { CategoryStrip } from '@/components/module/Products/Components/CategoryStrip';
import { BannerCarousel } from '@/components/module/Products/Components/BannerCarousel';
import { useSearchEntrance } from '@/components/module/Products/Components/SearchEntrance';
import { gradeColor, gradeLabel } from '@/components/module/Products/Components/ListingCard';
import { useDashboard } from '@/components/utils/Context/DashboardContext';
import { searchCandidates, parseSearch, rankMatches } from '@/lib/productSearch';
import { selectOffers, cleanRam, gradeOf } from '@/lib/inventoryOffers';
import { PRICE_SLOTS, SORT_OPTIONS, matchesAnySlot, sortProducts } from '@/lib/priceSlots';

const VALID_SORTS = new Set(SORT_OPTIONS.map(o => o.id));
const VALID_SLOTS = new Set(PRICE_SLOTS.map(s => s.id));
const GRADE_ORDER = ['A', 'B', 'C', 'D'];
// TODO: confirm these one-liners against /grading before going live.
const GRADE_NOTES = { A: 'Like new, no visible marks', B: 'Light signs of use', C: 'Visible wear, fully working', D: 'Heavy wear, fully working' };
const FACETS = ['price', 'category', 'brand', 'grade', 'ram'];
const ramsOf = (p) => (p.offers || []).map(o => o.ram);

// All filter state lives in the URL (?category=&brand=&price=&grade=&ram=&sort=&search=),
// so filtered views can be shared, bookmarked and linked to.
export default function ProductsClient({ initialProducts = [], initialBanners = [] }) {
    const { productData, hasProductSnapshot, isLoading, loadFailed, retry } = useDashboard();
    // Server-rendered products show immediately; live data replaces them.
    const products = hasProductSnapshot ? productData : initialProducts;
    const loading = isLoading && products.length === 0;

    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
    const [isMobileSortOpen, setIsMobileSortOpen] = useState(false);
    // Rows (photo, specs, price) by default on desktop; phones always use the grid.
    const [view, setView] = useState('list');
    // Set when the page was opened from the header search: shows a Close button.
    const { close: closeSection } = useSearchEntrance();

    const filters = useMemo(() => ({
        category: searchParams.getAll('category'),
        brand: searchParams.getAll('brand'),
        price: searchParams.getAll('price').filter(id => VALID_SLOTS.has(id)),
        grade: searchParams.getAll('grade').filter(Boolean).map(gradeOf),
        ram: searchParams.getAll('ram').filter(Boolean).map(cleanRam),
        search: searchParams.get('search') || '',
    }), [searchParams]);

    const sortParam = searchParams.get('sort');
    const sort = VALID_SORTS.has(sortParam) ? sortParam : 'relevance';

    const updateUrlParams = useCallback((key, value) => {
        const params = new URLSearchParams(searchParams.toString());
        params.delete(key);
        if (Array.isArray(value)) value.forEach(v => params.append(key, v));
        else if (value) params.set(key, value);
        const qs = params.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, [searchParams, router, pathname]);

    const handleFilterChange = useCallback((type, value) => {
        const current = filters[type];
        const next = current.includes(value) ? current.filter(item => item !== value) : [...current, value];
        updateUrlParams(type, next);
    }, [filters, updateUrlParams]);

    const handleSearch = useCallback((term) => updateUrlParams('search', term.trim()), [updateUrlParams]);
    const handleSort = useCallback((value) => { updateUrlParams('sort', value === 'relevance' ? '' : value); setIsMobileSortOpen(false); }, [updateUrlParams]);
    const pickCategory = useCallback((cat) => updateUrlParams('category', cat ? [cat] : []), [updateUrlParams]);
    const clearAllFilters = useCallback(() => {
        // Keep the chosen sort order when clearing filters.
        router.replace(sort !== 'relevance' ? `${pathname}?sort=${sort}` : pathname, { scroll: false });
    }, [router, pathname, sort]);

    // Run the ranked search once. The grid and all facet counts share its eligible offers.
    const intent = useMemo(() => parseSearch(filters.search).intent, [filters.search]);
    // Results update as you type, so the last word may still be half-typed:
    // let it match the start of a word ("mac" finds MacBooks), as the suggestions do.
    const results = useMemo(() => searchCandidates(products, filters.search, true), [products, filters.search]);
    const matchingProducts = useCallback((except) => {
        const facets = { ...filters, search: '' };
        return results.map(p => selectOffers(p, facets, except)).filter(Boolean);
    }, [results, filters]);

    const filteredAndSortedProducts = useMemo(
        () => {
            const matches = matchingProducts();
            if (sort === 'relevance') return rankMatches(matches, intent);
            const sorted = sortProducts(matches, sort);
            if (!intent?.gaming) return sorted;
            return sorted.map(p => ({
                ...p, graphicsLabel: p.offers.find(o => o.price === p.startingPrice)?.gpu || 'GPU not listed',
            }));
        },
        [matchingProducts, sort, intent]
    );

    const { picks, rest } = useMemo(() => splitPicks(filteredAndSortedProducts), [filteredAndSortedProducts]);
    const searching = Boolean(filters.search.trim());
    const options = useMemo(() => {
        if (loading || !searching || filteredAndSortedProducts.length) return [];
        return alternatives(products, filters, results);
    }, [loading, searching, filteredAndSortedProducts, products, filters, results]);

    const tracking = useSearchTracking({
        term: filters.search, picks, rest,
        ready: !loading && (hasProductSnapshot || products.length > 0),
        filterKey: JSON.stringify(filters),
    });

    const uniqueCategories = useMemo(() => [...new Set(products.map(p => p.category).filter(Boolean))].sort(), [products]);
    const uniqueBrands = useMemo(() => [...new Set(products.map(p => p.brand).filter(Boolean))].sort(), [products]);
    // Conditions come straight from Stock_Type: letters first (A–D), then words like "Open Box".
    const uniqueGrades = useMemo(() => [...new Set(products.flatMap(p => p.availableConditions || []).filter(Boolean))]
        .sort((a, b) => ((GRADE_ORDER.indexOf(a) + 1) || 99) - ((GRADE_ORDER.indexOf(b) + 1) || 99) || String(a).localeCompare(String(b))), [products]);
    const uniqueRams = useMemo(() => [...new Set(products.flatMap(ramsOf).filter(Boolean))].sort((a, b) => parseFloat(a) - parseFloat(b)), [products]);

    const categoryTiles = useMemo(() => uniqueCategories.map(name => ({
        name,
        image: products.find(p => p.category === name && p.image)?.image || null,
    })), [uniqueCategories, products]);

    const sections = useMemo(() => {
        const base = Object.fromEntries(FACETS.map(f => [f, matchingProducts(f)]));
        const build = (key, values, { label = v => v, test, color, sub }) => values
            .map(v => ({ value: v, label: label(v), count: base[key].filter(p => test(p, v)).length, checked: filters[key].includes(v), color: color?.(v), sub: sub?.(v) }))
            .filter(o => o.count > 0 || o.checked); // hide empty options unless already selected
        return [
            { key: 'price', title: 'Price', options: build('price', PRICE_SLOTS.map(s => s.id), { label: id => PRICE_SLOTS.find(s => s.id === id).label, test: (p, v) => p.offers.some(o => matchesAnySlot(o.price, [v])) }) },
            { key: 'category', title: 'Category', options: build('category', uniqueCategories, { test: (p, v) => p.category === v }) },
            { key: 'brand', title: 'Brand', options: build('brand', uniqueBrands, { test: (p, v) => p.brand === v }) },
            { key: 'grade', title: 'Condition grade', options: build('grade', uniqueGrades, { label: gradeLabel, test: (p, v) => (p.availableConditions || []).includes(v), color: gradeColor, sub: g => GRADE_NOTES[g] }) },
            { key: 'ram', title: 'RAM', options: build('ram', uniqueRams, { test: (p, v) => ramsOf(p).includes(v) }) },
        ].filter(s => s.options.length > 0);
    }, [matchingProducts, filters, uniqueCategories, uniqueBrands, uniqueGrades, uniqueRams]);

    // Nothing matches: suggest removing one filter, with how many models each brings back.
    const relaxSuggestions = useMemo(() => {
        if (loading || filteredAndSortedProducts.length) return [];
        const labelOf = (key, v) => key === 'price' ? PRICE_SLOTS.find(s => s.id === v)?.label || v : key === 'grade' ? gradeLabel(v) : v;
        const out = [];
        for (const key of FACETS) {
            for (const v of filters[key]) {
                const relaxed = { ...filters, [key]: filters[key].filter(x => x !== v), search: '' };
                const count = results.map(p => selectOffers(p, relaxed)).filter(Boolean).length;
                if (count > 0) out.push({ key: `${key}:${v}`, label: labelOf(key, v), count, onClick: () => handleFilterChange(key, v) });
            }
        }
        return out.sort((a, b) => b.count - a.count).slice(0, 3);
    }, [loading, filteredAndSortedProducts.length, filters, results, handleFilterChange]);

    const activeFilterCount = filters.category.length + filters.brand.length + filters.price.length + filters.grade.length + filters.ram.length + (filters.search ? 1 : 0);

    return (
        <>
            <CategoryStrip categories={categoryTiles} active={filters.category} onPick={pickCategory} />
            {/* Phones hide the offers while searching so results come first; desktop keeps them so the page doesn't jump while you type. */}
            <div className={searching ? 'hidden lg:block' : undefined}>
                <BannerCarousel initialBanners={initialBanners} />
            </div>

            <div className="flex gap-5 items-start">
                <FilterSidebar
                    sections={sections}
                    onToggle={handleFilterChange}
                    clearAllFilters={clearAllFilters}
                    activeFilterCount={activeFilterCount}
                    isMobileFiltersOpen={isMobileFiltersOpen}
                    onClose={() => setIsMobileFiltersOpen(false)}
                    resultCount={filteredAndSortedProducts.length}
                />

                <div className="flex-1 min-w-0 flex flex-col gap-3.5" onClickCapture={tracking.capture}>
                    <ProductToolbar
                        count={filteredAndSortedProducts.length}
                        loading={loading}
                        intent={sort === 'relevance' ? intent : undefined}
                        filters={filters}
                        sort={sort}
                        setSort={handleSort}
                        handleSearch={handleSearch}
                        removeFilter={handleFilterChange}
                        clearAllFilters={clearAllFilters}
                        view={view}
                        setView={setView}
                        onClose={closeSection}
                    />
                    {process.env.NEXT_PUBLIC_WORKLOAD_HINTS === 'true' && searching && !loading &&
                        !results.length && products.length > 0 && (
                            <WorkloadHint products={products} filters={filters} onChoose={value => {
                                tracking.alternative('search');
                                handleSearch(value);
                            }} />
                        )}
                    {intent?.semantic && sort === 'relevance' && rest.length > 0 && !picks.length && !intent.gaming && (
                        <p className="text-sm text-gray-700">No top picks for this workload. These alternatives match your filters. Check software requirements before ordering.</p>
                    )}
                    {intent?.gaming && sort !== 'relevance' && !loading && rest.length > 0 && (
                        <p className="text-sm text-gray-600">Showing matching models. Sort by relevance to see gaming picks.</p>
                    )}
                    {intent?.gaming && sort === 'relevance' && !loading && !picks.length && rest.length > 0 && (
                        <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
                            <strong>No confirmed gaming picks for this search.</strong>
                            <p className="mt-1">The alternatives below match your other requirements. Check the GPU and game requirements before buying.</p>
                        </div>
                    )}
                    {!!picks.length && <SearchPicks picks={picks} intent={intent} />}
                    {!!picks.length && !!rest.length && (
                        <h2 className="mt-2 text-base font-semibold">Other matching models ({rest.length})</h2>
                    )}
                    {!!options.length && (
                        <section className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
                            <h2 className="font-bold text-gray-900">No exact matches</h2>
                            <p className="text-sm text-gray-600">Change one requirement to see available models.</p>
                            <div className="flex flex-wrap gap-2">
                                {options.map(option => (
                                    <button key={option.key} type="button" onClick={() => { tracking.alternative(option.key); updateUrlParams(option.key, option.value); }}
                                        className="rounded-full bg-green-50 border border-green-200 text-green-900 text-sm px-4 py-2 hover:bg-green-100">
                                        {option.label} ({option.count})
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}
                    {!options.length && (rest.length > 0 || !picks.length) && (
                        <ProductGrid
                            products={rest}
                            loading={loading}
                            clearAllFilters={clearAllFilters}
                            view={view}
                            suggestions={relaxSuggestions}
                            failed={loadFailed && products.length === 0}
                            onRetry={retry}
                        />
                    )}
                </div>
            </div>

            {/* Mobile: sticky Sort | Filter bar */}
            <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 bg-white border-t border-[#E3EBE6] shadow-[0_-6px_20px_-10px_rgba(10,31,20,.2)]">
                <button type="button" onClick={() => setIsMobileSortOpen(true)} className="h-[54px] flex items-center justify-center gap-2 border-r border-[#E3EBE6] text-[14.5px] font-bold text-[#0A1A0E]">
                    <svg aria-hidden="true" className="w-[17px] h-[17px] text-[#1B5E3B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16" /></svg>
                    Sort
                </button>
                <button type="button" onClick={() => setIsMobileFiltersOpen(true)} aria-controls="product-filters" aria-expanded={isMobileFiltersOpen} className="h-[54px] flex items-center justify-center gap-2 text-[14.5px] font-bold text-[#0A1A0E]">
                    <svg aria-hidden="true" className="w-[17px] h-[17px] text-[#1B5E3B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /></svg>
                    Filter
                    {activeFilterCount > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#1B5E3B] text-white text-[11.5px] flex items-center justify-center">{activeFilterCount}</span>}
                </button>
            </div>

            {isMobileSortOpen && (
                <div className="lg:hidden fixed inset-0 z-[70] bg-[rgba(10,26,14,.4)] flex items-end" onClick={() => setIsMobileSortOpen(false)}>
                    <div role="listbox" aria-label="Sort by" className="w-full bg-white rounded-t-[18px] pt-2 pb-4" onClick={e => e.stopPropagation()}>
                        <div className="text-xs font-extrabold tracking-[.08em] uppercase text-[#4A6355] px-5 py-3">Sort by</div>
                        {SORT_OPTIONS.map(o => {
                            const active = o.id === sort;
                            return (
                                <button key={o.id} type="button" role="option" aria-selected={active} onClick={() => handleSort(o.id)} className={`w-full h-[50px] px-5 flex items-center justify-between text-[15px] ${active ? 'font-extrabold text-[#1B5E3B]' : 'font-medium text-[#24402F]'}`}>
                                    {o.label}
                                    <span className={`w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center ${active ? 'border-[#1B5E3B]' : 'border-[#B8C9BF]'}`}>{active && <span className="w-2 h-2 rounded-full bg-[#1B5E3B]" />}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
}
