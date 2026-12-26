"use client";

import { useEffect, useState } from 'react';
import { wantsEntrance } from '@/lib/searchTransition';

// Next.js mounts this wrapper fresh on every page change (unlike layout.js),
// so each new page eases in. Phones slide sideways (and the other way after
// Back); larger screens rise slightly. Styles: .gr-page-in / .gr-page-back in
// globals.css (turned off with "reduce motion").
//
// Skipped on the very first page load (nothing to transition from, and it
// keeps the first paint fast), and when the products page drops in from the
// header search, which has its own entrance.

let firstPage = true;
let wentBack = false;
if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => { wentBack = true; });
}

export default function Template({ children }) {
    const [className] = useState(() => {
        if (typeof window === 'undefined' || firstPage || wantsEntrance()) return undefined;
        return wentBack ? 'gr-page-back' : 'gr-page-in';
    });
    useEffect(() => {
        firstPage = false;
        wentBack = false;
    }, []);
    return <div className={className}>{children}</div>;
}
