"use client";

import { Suspense, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useDashboard } from '../Context/DashboardContext';
import { suggestions, searchUrl } from '@/lib/productSearch';
import { suggestionClick } from '@/lib/searchTracking';
import { productPath } from '@/lib/slug';
import { openProductsFromSearch, takeFocus } from '@/lib/searchTransition';

// On /products the results update as you type; the address bar follows after this pause.
const LIVE_DELAY_MS = 300;

const emptyParams = new URLSearchParams();

function SearchInput({ initial, path, params, onSearch, className = '' }) {
    const router = useRouter();
    const [term, setTerm] = useState(initial);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const [syncedInitial, setSyncedInitial] = useState(initial);
    const input = useRef(null);
    const liveTimer = useRef(null);
    const id = useId();
    const isProducts = path === '/products';
    // The search changed outside this box (a filter chip removed, Back pressed):
    // show it, unless it is just what we typed (trailing spaces aside).
    if (initial !== syncedInitial) {
        setSyncedInitial(initial);
        if (initial !== term.trim()) setTerm(initial);
    }
    const query = useDeferredValue(term);
    // On /products the results below update live, so no suggestion list there.
    const visible = open && Boolean(term.trim()) && !isProducts;
    const { productData, isLoading, hasProductSnapshot } = useDashboard(visible);
    const matches = useMemo(() => visible ? suggestions(productData, query, params) : [],
        [visible, productData, query, params]);
    const pending = isLoading || query !== term;
    const items = pending ? [] : matches;
    const selected = visible && items[active];

    // Arriving on /products from the header search: keep the cursor in the box.
    useEffect(() => {
        if (takeFocus()) input.current?.focus({ preventScroll: true });
        return () => clearTimeout(liveTimer.current);
    }, []);

    // Fetch the products page ahead of time, so clicking the search box opens it at once.
    useEffect(() => {
        if (!isProducts) router.prefetch('/products');
    }, [isProducts, router]);

    function close() {
        setOpen(false);
        setActive(-1);
    }

    // Anywhere but /products, clicking the search box opens the products page,
    // which drops in under the header with every product listed.
    function openProducts() {
        if (isProducts) return setOpen(true);
        openProductsFromSearch();
        onSearch?.();
        router.push(searchUrl(path, params, term));
    }

    function typed(value) {
        setTerm(value);
        setActive(-1);
        setOpen(true);
        if (!isProducts) return;
        clearTimeout(liveTimer.current);
        liveTimer.current = setTimeout(
            () => router.replace(searchUrl(path, params, value), { scroll: false }),
            LIVE_DELAY_MS
        );
    }

    function navigate(product) {
        clearTimeout(liveTimer.current);
        if (product) suggestionClick(term, product, items);
        close();
        input.current?.blur();
        onSearch?.();
        router.push(product ? productPath(product) : searchUrl(path, params, term));
    }

    function keyDown(e) {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
            if (isProducts) input.current?.blur();
        } else if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault();
            setOpen(true);
            if (!items.length) return;
            const next = e.key === 'ArrowDown' ? (active + 1) % items.length :
                active <= 0 ? items.length - 1 : active - 1;
            setActive(next);
            document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' });
        }
    }

    return (
        <form role="search" className={'relative min-w-0 ' + className}
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}
            onSubmit={e => { e.preventDefault(); if (term.trim() || initial) navigate(selected); }}>
            <button type="submit" aria-label="Search" className="absolute left-1 top-0 h-full w-11 grid place-items-center text-gray-500">
                <Search size={20} aria-hidden="true" />
            </button>
            <input ref={input} type="text" inputMode="search" autoComplete="off" maxLength={180}
                role="combobox" aria-label="Search products" aria-autocomplete="list"
                aria-expanded={visible} aria-controls={visible ? id : undefined}
                aria-activedescendant={selected ? id + '-' + active : undefined}
                value={term} onFocus={openProducts} onClick={openProducts}
                onKeyDown={keyDown} onChange={e => typed(e.target.value)}
                placeholder="Search products, categories and more"
                className="w-full h-11 lg:h-12 rounded-full border border-gray-200 bg-[#f4f5f6] pl-12 pr-10 text-base text-gray-900 placeholder:text-gray-500 outline-none focus:bg-white focus:border-green-700 focus:ring-2 focus:ring-green-100" />
            {term && <button type="button" aria-label="Clear search"
                className="absolute right-1 top-0 grid place-items-center w-10 h-full text-gray-500"
                onClick={() => {
                    clearTimeout(liveTimer.current); setTerm(''); close(); input.current?.focus();
                    if (initial) router.replace(searchUrl(path, params, ''), { scroll: false });
                }}><X size={17} /></button>}
            {visible && (
                <div className="absolute inset-x-0 top-full mt-2 z-50 rounded-2xl border border-gray-200 bg-white shadow-xl overflow-auto max-h-[55dvh]"
                    onMouseDown={e => e.preventDefault()}>
                    <div aria-live="polite" className="px-4 pt-3 pb-2 text-xs text-gray-500">
                        {pending ? 'Searching…' : !hasProductSnapshot ? 'Suggestions unavailable. Press Enter to search.' :
                            items.length ? 'Suggested products' : 'No matches. Try a model or a wider budget.'}
                    </div>
                    <ul id={id} role="listbox" aria-label="Product suggestions">
                        {items.map((product, i) => (
                            <li role="option" key={product.id} id={id + '-' + i} aria-selected={i === active}
                                onClick={() => navigate(product)}
                                className={'flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-green-50 ' + (i === active ? 'bg-green-50' : '')}>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-sm font-semibold text-gray-900">{product.model}</div>
                                    <div className="truncate text-xs text-gray-600">
                                        {[product.graphicsLabel, product.baseSpecs.ram, product.baseSpecs.storage, product.availableConditions.join(' / '),
                                            product.totalStock + ' in stock'].filter(Boolean).join(' · ')}
                                    </div>
                                </div>
                                <ArrowUpRight size={16} aria-hidden="true" />
                            </li>
                        ))}
                    </ul>
                    <button type="button" onClick={() => navigate(null)}
                        className="block w-full text-left truncate border-t border-gray-100 px-4 py-3 text-sm font-semibold text-green-800">
                        Search for “{term}”
                    </button>
                </div>
            )}
        </form>
    );
}

function ConnectedSearch(props) {
    const path = usePathname();
    const params = useSearchParams();
    const initial = path === '/products' ? params.get('search') || '' : '';
    // One box for all of /products (typing changes ?search=, which must not
    // reset what is being typed); a fresh box on every other page.
    return <SearchInput key={path === '/products' ? path : path + '?' + initial} {...props} path={path} initial={initial}
        params={path === '/products' ? params : emptyParams} />;
}

export function SearchBar(props) {
    return <Suspense fallback={<div className="h-11 lg:h-12 rounded-full bg-gray-100" />}>
        <ConnectedSearch {...props} />
    </Suspense>;
}
