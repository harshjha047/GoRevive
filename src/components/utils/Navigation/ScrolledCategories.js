"use client";

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useDashboard } from '../Context/DashboardContext';

// Pages with the big category strip at the top.
const PAGES = ['/', '/products'];
// Scrolled this far, the big strip is out of view, so the slim bar slides in.
const SHOW_AFTER_PX = 220;

const DISPLAY = { Mobile: 'Phones' };
const plural = (c) => DISPLAY[c] || (c.endsWith('s') ? c : `${c}s`);

function Bar() {
    const pathname = usePathname() || '/';
    const params = useSearchParams();
    const onPage = PAGES.includes(pathname);
    const { uniqueCategories = [] } = useDashboard(onPage);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        if (!onPage) return undefined;
        let frame = 0;
        const check = () => {
            frame = 0;
            setScrolled(window.scrollY > SHOW_AFTER_PX);
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
        check();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [onPage]);

    if (!onPage || uniqueCategories.length === 0) return null;

    const picked = pathname === '/products' ? params.getAll('category') : [];
    const visible = scrolled;
    const items = [{ label: 'All', href: '/products', active: pathname === '/products' && picked.length === 0 },
        ...uniqueCategories.map((c) => ({
            label: plural(c),
            href: `/products?category=${encodeURIComponent(c)}`,
            active: picked.length === 1 && picked[0] === c,
        }))];

    return (
        // Height animates from 0 with the grid-rows trick; hidden from Tab and screen readers while collapsed.
        <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${visible ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
            aria-hidden={!visible} inert={!visible}>
            <div className="overflow-hidden">
                <nav aria-label="Categories" className="border-t border-gray-100">
                    <ul className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-3 scrollbar-hide sm:justify-center sm:gap-2 sm:px-6 lg:gap-6">
                        {items.map((it) => (
                            <li key={it.href} className="shrink-0">
                                <Link href={it.href} scroll={pathname !== '/products'} aria-current={it.active ? 'page' : undefined}
                                    className={`flex h-10 items-center border-b-2 px-2.5 text-[13px] sm:text-[13.5px] ${it.active ? 'border-g600 font-bold text-g600' : 'border-transparent font-semibold text-gray-700 hover:text-g600'}`}>
                                    {it.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
        </div>
    );
}

/**
 * Slim, text-only category bar that slides in under the pinned header once the
 * big category strip has scrolled away (homepage and /products only).
 */
export function ScrolledCategories() {
    return <Suspense fallback={null}><Bar /></Suspense>;
}
