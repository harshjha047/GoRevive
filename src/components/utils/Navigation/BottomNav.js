"use client";

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Headset, House, LayoutGrid, LogIn, UserRound } from 'lucide-react';
import { useAuth } from '../Context/AuthContext';

// Pages where a floating bar would get in the way (checkout's pay button,
// internal staff tools).
const HIDDEN_ON = ['/checkout', '/hr', '/qc'];

const startsWith = (path, base) => path === base || path.startsWith(base + '/');

// Pill motion ("like water"): the edge moving toward the new tab leads and the
// other edge follows a beat later with a little overshoot, so the pill
// stretches across and then settles, with a slight squash on the way.
const PILL_CSS = `
.gr-pill{transition:left .34s cubic-bezier(.3,1.1,.5,1),right .34s cubic-bezier(.3,1.1,.5,1),opacity .2s}
.gr-pill.go-right{transition:right .34s cubic-bezier(.3,1.1,.5,1),left .52s cubic-bezier(.4,1.35,.5,1) .07s,opacity .2s}
.gr-pill.go-left{transition:left .34s cubic-bezier(.3,1.1,.5,1),right .52s cubic-bezier(.4,1.35,.5,1) .07s,opacity .2s}
@keyframes grSquashA{0%{transform:scaleY(1)}35%{transform:scaleY(.86)}70%{transform:scaleY(1.04)}100%{transform:scaleY(1)}}
@keyframes grSquashB{0%{transform:scaleY(1)}35%{transform:scaleY(.86)}70%{transform:scaleY(1.04)}100%{transform:scaleY(1)}}
.gr-pill.sq-a{animation:grSquashA .55s ease-out}
.gr-pill.sq-b{animation:grSquashB .55s ease-out}
.gr-tab-label{transition:max-width .45s cubic-bezier(.3,1.2,.4,1),margin-left .45s cubic-bezier(.3,1.2,.4,1),opacity .3s}
.gr-tab-icon{transition:color .35s,transform .45s cubic-bezier(.3,1.6,.5,1)}
@media (prefers-reduced-motion:reduce){.gr-pill,.gr-tab-label,.gr-tab-icon{transition:none!important;animation:none!important}}`;

// Sizes the pill position is worked out from (match the classes below).
const TAB = 48;   // inactive tab width (21px icon + 13.5px padding each side)
const GAP = 4;    // gap-1
const PAD = 6;    // p-1.5

/**
 * Phone-only floating bottom navigation: Home, Products, Support and
 * Profile (signed in) or Login (signed out). The current tab shows its name
 * on a white pill that flows to the tab you tap; the others show an icon only
 * (each still has a label for screen readers). Hidden from the sm breakpoint
 * up, where the header has these links.
 */
export function BottomNav() {
    const pathname = usePathname() || '/';
    const { isAuthenticated } = useAuth();

    const tabs = [
        { href: '/', label: 'Home', Icon: House, active: pathname === '/' },
        { href: '/products', label: 'Products', Icon: LayoutGrid, active: startsWith(pathname, '/products') },
        { href: '/support', label: 'Support', Icon: Headset, active: startsWith(pathname, '/support') },
        isAuthenticated
            ? { href: '/dashboard', label: 'Profile', Icon: UserRound, active: startsWith(pathname, '/dashboard') }
            : { href: '/login', label: 'Login', Icon: LogIn, active: startsWith(pathname, '/login') },
    ];
    const activeIndex = tabs.findIndex((t) => t.active);

    // Which way the pill travels, worked out when the active tab changes.
    const [motion, setMotion] = useState({ from: activeIndex, dir: '', bump: 0 });
    if (activeIndex !== -1 && activeIndex !== motion.from) {
        setMotion((m) => ({
            from: activeIndex,
            dir: m.from === -1 ? '' : activeIndex > m.from ? 'go-right' : 'go-left',
            bump: m.from === -1 ? m.bump : m.bump + 1,
        }));
    }

    if (HIDDEN_ON.some(p => startsWith(pathname, p))) return null;

    // Every tab before or after the active one is a plain 48px icon, so the
    // pill's edges are known without measuring; the active tab (and the bar)
    // grows with its label and the pill's insets follow it.
    const shown = activeIndex === -1 ? motion.from : activeIndex;
    const pillStyle = shown === -1 ? { left: PAD, right: PAD, opacity: 0 } : {
        left: PAD + shown * (TAB + GAP),
        right: PAD + (tabs.length - 1 - shown) * (TAB + GAP),
        opacity: activeIndex === -1 ? 0 : 1,
    };
    const squash = motion.bump === 0 ? '' : motion.bump % 2 ? 'sq-a' : 'sq-b';

    return (
        <>
            {/* Keeps the end of the page clear of the floating bar. Rendered
                after the footer, so it uses the footer's colour. */}
            <div aria-hidden="true" className="h-24 bg-[#F7F8F6] sm:hidden" />
            <nav aria-label="Main"
                className="sm:hidden fixed inset-x-0 z-40 flex justify-center pointer-events-none bottom-[calc(16px+env(safe-area-inset-bottom))]">
                <style>{PILL_CSS}</style>
                <ul className="relative pointer-events-auto flex items-center gap-1 p-1.5 rounded-full border border-white/70 bg-[#ECEEF1]/90 backdrop-blur-md shadow-[0_10px_30px_rgba(17,24,39,0.14)]">
                    <li aria-hidden="true" className={`gr-pill absolute top-1.5 bottom-1.5 rounded-full bg-white shadow-[0_2px_8px_rgba(17,24,39,0.10)] ${motion.dir} ${squash}`} style={pillStyle} />
                    {tabs.map(({ href, label, Icon, active }) => (
                        <li key={label} className="relative z-[1]">
                            <Link href={href} aria-label={label} aria-current={active ? 'page' : undefined}
                                className={`flex h-11 items-center justify-center rounded-full active:[&>svg]:scale-[.88] ${active ? 'pl-3.5 pr-4 text-[#1B5E3B]' : 'min-w-12 px-[13.5px] text-gray-700'}`}>
                                <Icon size={active ? 20 : 21} strokeWidth={active ? 2 : 1.8} aria-hidden="true" className="gr-tab-icon shrink-0" />
                                <span aria-hidden="true" className={`gr-tab-label overflow-hidden whitespace-nowrap text-[13px] font-bold ${active ? 'ml-[7px] max-w-[90px] opacity-100' : 'ml-0 max-w-0 opacity-0'}`}>{label}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>
        </>
    );
}
