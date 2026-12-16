"use client";

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { productPath } from './slug';
import { topics } from './searchMetrics';
import { siteState, saveChoice, searchId } from './searchConsent';

export const configured = process.env.NEXT_PUBLIC_SEARCH_ANALYTICS === 'true';
const signal = 'gr-search-preference';

function subscribe(listener) {
    window.addEventListener(signal, listener);
    window.addEventListener('focus', listener);
    return () => {
        window.removeEventListener(signal, listener);
        window.removeEventListener('focus', listener);
    };
}

function snapshot() {
    return configured ? siteState(window) : 'off';
}

function consent() {
    return snapshot() === 'on';
}

export function useSearchPreference() {
    return useSyncExternalStore(subscribe, snapshot, () => 'off');
}

export function useSearchConsent() {
    return useSearchPreference() === 'on';
}

export function setSearchConsent(enabled) {
    const state = saveChoice(window, enabled);
    window.dispatchEvent(new Event(signal));
    return state;
}

function send(event) {
    if (!consent()) return;
    try {
        fetch('/api/search-events', {
            method: 'POST', keepalive: true, credentials: 'same-origin', referrerPolicy: 'origin',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event),
        }).catch(() => {});
    } catch { /* Telemetry never blocks browsing. */ }
}

export function suggestionClick(term, product, items) {
    if (!consent()) return;
    try {
        send({ view: searchId(), tags: topics(term), kind: 'click', source: 'suggestion',
            count: items.length, position: items.indexOf(product) + 1, slug: product.slug });
    } catch { /* Best effort only. */ }
}

export function useSearchTracking({ term, ready, picks, rest, filterKey }) {
    const enabled = useSearchConsent();
    const active = useRef(null);
    const count = picks.length + rest.length;
    useEffect(() => {
        if (!enabled || !term.trim() || !ready) {
            active.current = null;
            return;
        }
        if (active.current?.key === filterKey) return;
        try {
            const data = { view: searchId(), tags: topics(term), count };
            active.current = { key: filterKey, data };
            send({ ...data, kind: 'results' });
        } catch { active.current = null; }
    }, [enabled, term, ready, count, filterKey]);

    function capture(event) {
        if (!active.current || active.current.key !== filterKey || !consent()) return;
        const anchor = event.target.closest('a[href]');
        if (!anchor) return;
        const list = [...picks, ...rest];
        const i = list.findIndex(p => productPath(p).split('?')[0] === anchor.pathname);
        if (i < 0) return;
        send({ ...active.current.data, kind: 'click', source: i < picks.length ? 'pick' : 'grid',
            position: i + 1, slug: list[i].slug });
    }
    function alternative(change) {
        if (active.current?.key === filterKey) send({ ...active.current.data, kind: 'alternative', change });
    }
    return { capture, alternative };
}
