"use client";

import { Suspense, useDeferredValue, useId, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useDashboard } from '../Context/DashboardContext';
import { suggestions, searchUrl } from '@/lib/productSearch';
import { suggestionClick } from '@/lib/searchTracking';
import { productPath } from '@/lib/slug';

const emptyParams = new URLSearchParams();

function SearchInput({ initial, path, params, onSearch, className = '' }) {
    const router = useRouter();
    const [term, setTerm] = useState(initial);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const input = useRef(null);
    const id = useId();
    const query = useDeferredValue(term);
    const visible = open && Boolean(term.trim());
    const { productData, isLoading, hasProductSnapshot } = useDashboard(visible);
    const matches = useMemo(() => visible ? suggestions(productData, query, params) : [],
        [visible, productData, query, params]);
    const pending = isLoading || query !== term;
    const items = pending ? [] : matches;
    const selected = visible && items[active];

    function close() {
        setOpen(false);
        setActive(-1);
    }

    function navigate(product) {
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
                value={term} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
                onKeyDown={keyDown} onChange={e => { setTerm(e.target.value); setActive(-1); setOpen(true); }}
                placeholder="Search products, categories and more"
                className="w-full h-11 lg:h-12 rounded-full border border-gray-200 bg-[#f4f5f6] pl-12 pr-10 text-base text-gray-900 placeholder:text-gray-500 outline-none focus:bg-white focus:border-green-700 focus:ring-2 focus:ring-green-100" />
            {term && <button type="button" aria-label="Clear search"
                className="absolute right-1 top-0 grid place-items-center w-10 h-full text-gray-500"
                onClick={() => {
                    setTerm(''); close(); input.current?.focus();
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
    return <SearchInput key={path + '?' + initial} {...props} path={path} initial={initial}
        params={path === '/products' ? params : emptyParams} />;
}

export function SearchBar(props) {
    return <Suspense fallback={<div className="h-11 lg:h-12 rounded-full bg-gray-100" />}>
        <ConnectedSearch {...props} />
    </Suspense>;
}
