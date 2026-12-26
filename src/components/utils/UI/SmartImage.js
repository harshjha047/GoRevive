"use client";

import Image from 'next/image';
import { useState } from 'react';
import { isRealPhoto } from '@/lib/site';

// Light grey device outline (same drawing as /images/placeholder-device.svg),
// inlined so it shows instantly with no network request.
export const PLACEHOLDER = "data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 240 160%22 role=%22img%22 aria-label=%22Photo coming soon%22%3E%3Crect x=%2252%22 y=%2222%22 width=%22136%22 height=%2288%22 rx=%228%22 fill=%22#F3F4F6%22 stroke=%22#CBD2D9%22 stroke-width=%225%22/%3E%3Ccircle cx=%2296%22 cy=%2255%22 r=%228%22 fill=%22#CBD2D9%22/%3E%3Cpath d=%22M70 98l30-28 20 18 14-12 36 22z%22 fill=%22#DCE1E6%22/%3E%3Cpath d=%22M34 118h172l-10 14H44z%22 fill=%22#CBD2D9%22/%3E%3C/svg%3E";

const fitFrom = (className = '') => (/\bobject-cover\b/.test(className) ? 'cover' : 'contain');

/**
 * next/image with an instant placeholder:
 *  - shown behind the photo while it loads,
 *  - shown on its own when there is no real photo, or it fails to load.
 * next/image serves WebP/AVIF at the right size, lazy-loads below the fold,
 * and reserves space so the layout doesn't jump (better LCP and CLS).
 * Pass `priority` only for the main above-the-fold image.
 */
export default function SmartImage({ src, alt, className, style, ...props }) {
    const [failedSrc, setFailedSrc] = useState(null);
    const usable = isRealPhoto(src) && failedSrc !== src;
    // next/image sizes the loading placeholder from the inline objectFit, so
    // mirror the object-cover / object-contain class here.
    const fit = fitFrom(className);
    return (
        <Image
            src={usable ? src : PLACEHOLDER}
            alt={alt || ''}
            placeholder={usable ? PLACEHOLDER : 'empty'}
            onError={() => setFailedSrc(src)}
            // A photo can fail before React is listening (server-rendered
            // pages): catch that case too, so the placeholder still shows.
            ref={usable ? (el) => { if (el?.complete && el.naturalWidth === 0) setFailedSrc(src); } : undefined}
            className={className}
            style={{ objectFit: fit, ...style }}
            {...props}
        />
    );
}
