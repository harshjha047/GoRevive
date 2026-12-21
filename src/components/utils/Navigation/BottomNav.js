"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Headset, House, LayoutGrid, LogIn, UserRound } from 'lucide-react';
import { useAuth } from '../Context/AuthContext';

// Pages where a floating bar would get in the way (checkout's pay button,
// internal staff tools).
const HIDDEN_ON = ['/checkout', '/hr', '/qc'];

const startsWith = (path, base) => path === base || path.startsWith(base + '/');

/**
 * Phone-only floating bottom navigation: Home, Products, Support and
 * Profile (signed in) or Login (signed out). The current tab shows as a white
 * pill with its name; the others show an icon only (each still has a label for
 * screen readers). Hidden from the sm breakpoint up, where the header has
 * these links.
 */
export function BottomNav() {
    const pathname = usePathname() || '/';
    const { isAuthenticated } = useAuth();

    if (HIDDEN_ON.some(p => startsWith(pathname, p))) return null;

    const tabs = [
        { href: '/', label: 'Home', Icon: House, active: pathname === '/' },
        { href: '/products', label: 'Products', Icon: LayoutGrid, active: startsWith(pathname, '/products') },
        { href: '/support', label: 'Support', Icon: Headset, active: startsWith(pathname, '/support') },
        isAuthenticated
            ? { href: '/dashboard', label: 'Profile', Icon: UserRound, active: startsWith(pathname, '/dashboard') }
            : { href: '/login', label: 'Login', Icon: LogIn, active: startsWith(pathname, '/login') },
    ];

    return (
        <>
            {/* Keeps the end of the page clear of the floating bar. Rendered
                after the footer, so it uses the footer's colour (bg-gray-800). */}
            <div aria-hidden="true" className="h-24 bg-gray-800 sm:hidden" />
            <nav aria-label="Main"
                className="sm:hidden fixed inset-x-0 z-40 flex justify-center pointer-events-none bottom-[calc(16px+env(safe-area-inset-bottom))]">
                <ul className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full border border-white/70 bg-[#ECEEF1]/90 backdrop-blur-md shadow-[0_10px_30px_rgba(17,24,39,0.14)]">
                    {tabs.map(({ href, label, Icon, active }) => (
                        <li key={label}>
                            <Link href={href} aria-label={label} aria-current={active ? 'page' : undefined}
                                className={active
                                    ? 'flex items-center gap-[7px] h-11 pl-3.5 pr-4 rounded-full bg-white text-[#1B5E3B] shadow-[0_2px_8px_rgba(17,24,39,0.10)]'
                                    : 'flex items-center justify-center w-12 h-11 rounded-full text-gray-700 active:bg-white/60'}>
                                <Icon size={active ? 20 : 21} strokeWidth={active ? 2 : 1.8} aria-hidden="true" />
                                {active && <span className="text-[13px] font-bold">{label}</span>}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>
        </>
    );
}
