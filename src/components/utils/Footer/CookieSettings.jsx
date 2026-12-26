"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { configured, setSearchConsent, useSearchPreference } from '@/lib/searchTracking';

function Controls({ choose }) {
    return (
        <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-semibold">
            <button type="button" className="rounded-full border border-green-900 bg-white text-green-900 px-2 py-2.5 hover:bg-green-50"
                onClick={() => choose(false)}>Essential only</button>
            <button type="button" className="rounded-full border border-green-900 bg-green-900 text-white px-2 py-2.5 hover:bg-green-800"
                onClick={() => choose(true)}>Accept all</button>
        </div>
    );
}

export function CookieSettings({ className = 'text-gray-400 hover:text-white' }) {
    const state = useSearchPreference();
    const path = usePathname();
    const dialog = useRef(null);
    const [error, setError] = useState('');
    const [dismissed, setDismissed] = useState(false);
    const blocked = ['dnt', 'gpc', 'cookies'].includes(state);

    useEffect(() => {
        // Rotate an expired attribution ID without extending the original choice.
        if (state === 'renew') setSearchConsent(true);
    }, [state, path]);

    if (!configured) return null;
    const showBanner = state === 'ask' && !dismissed &&
        !/^\/(checkout|login|cart|privacy-policy)(\/|$)/.test(path);

    function choose(allow) {
        const result = setSearchConsent(allow);
        if (result !== 'on' && result !== 'essential') {
            setError(allow ? 'Could not save this choice. Check site cookie permissions.' :
                'Could not clear your preference. Clear site cookies to remove it.');
            return;
        }
        setError('');
        dialog.current?.close();
    }

    function settings() {
        setDismissed(true);
        setError('');
        dialog.current?.showModal();
    }

    return (
        <>
            <button type="button" onClick={settings} className={className} aria-haspopup="dialog">
                Cookie settings
            </button>
            {showBanner && (
                <aside aria-label="Cookie choices" className="fixed z-[60] inset-x-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:left-6 sm:right-auto sm:w-[400px] lg:bottom-6 max-h-[65dvh] overflow-auto rounded-2xl border border-gray-200 bg-white p-5 text-left text-gray-900 shadow-xl">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-semibold text-base">Your cookie choices</h2>
                        <button type="button" className="text-xs underline underline-offset-2" onClick={settings}>Details</button>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-gray-600">
                        Essential cookies keep you signed in and support checkout. With your permission, we also
                        use analytics to see which searches lead to clicks and purchases.
                    </p>
                    <Controls choose={choose} />
                    {error && <p role="status" className="mt-2 text-sm">{error}</p>}
                </aside>
            )}
            <dialog ref={dialog} aria-labelledby="gr-cookies-title"
                className="m-auto w-[min(92vw,460px)] rounded-2xl p-6 text-left text-gray-900 shadow-xl backdrop:bg-black/30">
                <div className="flex items-center justify-between">
                    <h2 id="gr-cookies-title" className="text-lg font-bold">Cookie settings</h2>
                    <button type="button" onClick={() => dialog.current.close()} className="text-sm underline">Close</button>
                </div>
                <div className="space-y-3 my-4 text-sm leading-relaxed">
                    <p><strong>Essential cookies</strong> support login, cart and checkout. We remember your cookie choice for 180 days.</p>
                    <p><strong>Optional analytics · {state === 'on' ? 'On' : 'Off'}</strong></p>
                    <p>For 24 hours at a time, a random ID links search topics, result counts, product clicks and suggested filter changes to cart additions and purchases. Analytics records expire after 30 days.</p>
                    <p>You can change your choice here at any time. Declining analytics leaves shopping and search available.</p>
                    <Link href="/privacy-policy" className="text-green-900 underline" onClick={() => dialog.current.close()}>Privacy policy</Link>
                </div>
                {blocked ? (
                    <div>
                        <p className="text-sm">Your browser privacy settings keep analytics off.</p>
                        {state !== 'cookies' && <button type="button" className="mt-3 underline text-sm" onClick={() => choose(false)}>Keep essential cookies only</button>}
                    </div>
                ) : <Controls choose={choose} />}
                {error && <p role="status" className="mt-2 text-sm">{error}</p>}
            </dialog>
        </>
    );
}
