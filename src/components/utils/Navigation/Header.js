"use client";

import { useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronDown, MapPin, Menu, X } from 'lucide-react';
import { AuthNav } from './AuthNav';
import { CartNav } from './CartNav';
import { NavLinks } from './NavLinks';
import { SearchBar } from '../UI/SearchBar';
import SmartImage from '../UI/SmartImage';
import { useAuth } from '../Context/AuthContext';
import { imageUrl } from '@/lib/site';

const locationKey = 'gorevive.deliveryPreference';
function subscribe(listener) {
    window.addEventListener('storage', listener);
    window.addEventListener(locationKey, listener);
    return () => {
        window.removeEventListener('storage', listener);
        window.removeEventListener(locationKey, listener);
    };
}
function readLocation() {
    try { return localStorage.getItem(locationKey) || ''; }
    catch { return ''; }
}

function DeliveryPreference() {
    const dialog = useRef(null);
    const saved = useSyncExternalStore(subscribe, readLocation, () => '');
    const [fallback, setFallback] = useState('');
    const label = fallback || saved;
    function save(value) {
        try {
            if (value) localStorage.setItem(locationKey, value);
            else localStorage.removeItem(locationKey);
            window.dispatchEvent(new Event(locationKey));
            setFallback('');
        } catch { setFallback(value); }
        dialog.current.close();
    }
    return (
        <>
            <button type="button" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}
                className="flex items-center gap-1.5 text-left min-w-0 max-w-[32vw] lg:max-w-48">
                <MapPin className="shrink-0 text-green-800" size={19} />
                <span className="min-w-0">
                    <span className="block text-xs text-gray-600">Deliver to</span>
                    <span className="block truncate text-xs sm:text-sm font-semibold">{label || 'City / PIN'}</span>
                </span>
                <ChevronDown className="hidden sm:block shrink-0 text-gray-500" size={15} />
            </button>
            <dialog ref={dialog} aria-label="Delivery preference"
                className="m-auto w-[min(92vw,390px)] rounded-3xl bg-white p-6 shadow-xl backdrop:bg-black/30">
                <form key={label} onSubmit={e => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    save(data.get('city').trim() + ' ' + data.get('pin'));
                }} className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">Delivery preference</h2>
                        <button type="button" aria-label="Close" onClick={() => dialog.current.close()}><X size={20} /></button>
                    </div>
                    <p className="text-sm text-gray-600">Saved on this device only. Confirm your address and delivery availability at checkout.</p>
                    <label className="text-sm">City
                        <input name="city" autoComplete="address-level2" required pattern=".*[^ ].*" maxLength={50}
                            defaultValue={label.slice(0, -7)} className="block w-full rounded-xl border p-3 mt-1" />
                    </label>
                    <label className="text-sm">PIN code
                        <input name="pin" inputMode="numeric" autoComplete="postal-code" required pattern="[1-9][0-9]{5}"
                            maxLength={6} defaultValue={label.slice(-6)} className="block w-full rounded-xl border p-3 mt-1" />
                    </label>
                    <button type="submit" className="bg-gray-900 text-white rounded-full py-3">Save</button>
                    {label && <button type="button" onClick={() => save('')}>Clear preference</button>}
                </form>
            </dialog>
        </>
    );
}

export function Header() {
    const { isAuthenticated } = useAuth();
    const [open, setOpen] = useState(false);
    const toggle = useRef(null);
    const close = () => setOpen(false);
    return (
        <header className="sticky top-0 z-50 bg-white border-b border-gray-100 text-gray-900"
            onKeyDown={e => { if (open && e.key === 'Escape') { close(); toggle.current?.focus(); } }}>
            <div className="mx-auto max-w-[1680px] px-3 sm:px-6 lg:px-10 flex flex-wrap items-center gap-x-2 sm:gap-x-5 lg:gap-x-8 gap-y-2 py-2 lg:py-3">
                <Link href="/" aria-label="GoRevive home" onClick={close} className="shrink-0">
                    <SmartImage src={imageUrl('images/brand_logo.png')} alt="GoRevive"
                        width={240} height={80} priority className="object-contain w-[68px] sm:w-24 lg:w-28 h-12 lg:h-[60px]" />
                </Link>
                <DeliveryPreference />
                <div className="order-last w-full lg:order-none lg:flex-1 lg:max-w-[780px] min-w-0"
                    onFocus={close}>
                    <SearchBar onSearch={close} />
                </div>
                <div className="ml-auto flex items-center gap-1 sm:gap-3">
                    <div className="hidden sm:block"><CartNav /></div>
                    <Link onClick={close} href={isAuthenticated ? '/dashboard' : '/login'}
                        className="rounded-full bg-gray-900 px-3 sm:px-6 py-2.5 lg:py-3 text-xs sm:text-sm text-white font-semibold hover:bg-green-900">
                        {isAuthenticated ? 'Account' : 'Login'}
                    </Link>
                    {/* <button type="button" ref={toggle} aria-label="Toggle navigation" aria-expanded={open}
                        aria-controls="site-nav" onClick={() => setOpen(!open)} className="p-1.5 sm:p-2">
                        {open ? <X size={20} /> : <Menu size={20} />}
                    </button> */}
                </div>
            </div>
            {open && (
                <div className="absolute right-3 sm:right-8 top-full mt-1 rounded-2xl bg-white shadow-xl border border-gray-100 p-4 w-[min(94vw,340px)] max-h-[70dvh] overflow-auto"
                    id="site-nav" onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== toggle.current) close(); }}>
                    <nav aria-label="Main" className="flex flex-col gap-1">
                        <NavLinks onClick={close} />
                        <Link href="/cart" onClick={close} className="px-4 py-2 text-sm">Cart</Link>
                    </nav>
                    <div className="flex flex-col gap-3 border-t border-gray-100 py-4 mt-3 text-sm">
                        <a href="tel:01142758155">011 4275 8155</a>
                        <a href="mailto:support@gorevive.in">support@gorevive.in</a>
                    </div>
                    {isAuthenticated ? <AuthNav /> : <Link href="/login" onClick={close} className="font-semibold text-sm text-green-800">Sign up</Link>}
                </div>
            )}
        </header>
    );
}
