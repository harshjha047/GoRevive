"use client";

import { useEffect, useMemo, useState } from 'react';
import { workloadPhrase, suggestionFor } from '@/lib/semantic/phrase';

export function WorkloadHint({ products, filters, onChoose }) {
    const request = useMemo(() => workloadPhrase(filters.search, products), [filters.search, products]);
    const [answer, setAnswer] = useState(null);
    const phrase = request?.phrase;
    useEffect(() => {
        if (!phrase) return;
        const abort = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const response = await fetch('/api/search-workload', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    credentials: 'omit', referrerPolicy: 'origin', cache: 'no-store',
                    body: JSON.stringify({ phrase }), signal: abort.signal,
                });
                if (!response.ok) return;
                const { key } = await response.json();
                if (key && !abort.signal.aborted) setAnswer({ phrase, key });
            } catch { /* Existing zero-result recovery remains available. */ }
        }, 250);
        const timeout = setTimeout(() => abort.abort(), 8000);
        return () => { clearTimeout(timer); clearTimeout(timeout); abort.abort(); };
    }, [phrase]);
    const option = answer && answer.phrase === phrase && suggestionFor(answer.key, request, products, filters);
    if (!option) return null;
    return (
        <section aria-live="polite" className="rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="text-sm font-semibold">Did you mean {option.name.toLowerCase()}?</p>
            <button type="button" className="mt-2 text-sm font-medium text-green-900 underline underline-offset-4"
                onClick={() => onChoose(option.value)}>
                Search for “{option.value}” ({option.count})
            </button>
        </section>
    );
}
