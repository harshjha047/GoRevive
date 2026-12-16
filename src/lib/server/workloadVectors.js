import { nearest } from '../semantic/match.js';

// A single local embedding model only sees the examples and the activity phrase.
// The origin and model are fixed. No client-provided URL or external fallback.
export function createMatcher(profiles, request = fetch) {
    const keys = Object.keys(profiles);
    let pending;
    let retryAt = 0;
    let active = 0;

    async function embed(input) {
        const response = await request('http://127.0.0.1:11434/api/embed', {
            method: 'POST', redirect: 'error', cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: 'embeddinggemma', input }),
            signal: AbortSignal.timeout(3500),
        });
        if (!response.ok) throw new Error('Embedding model unavailable');
        const vectors = (await response.json()).embeddings;
        if (!Array.isArray(vectors) || vectors.length !== input.length || vectors.some(v =>
            !Array.isArray(v) || v.length < 2 || v.length > 4096 ||
            !v.every(Number.isFinite) || !v.some(n => n !== 0))) throw new Error('Invalid embeddings');
        return vectors;
    }

    async function build() {
        const docs = keys.map(k => profiles[k].name + ': ' + profiles[k].examples.slice(0, 3).join('. '));
        const vectors = await embed(docs);
        if (vectors.some(v => v.length !== vectors[0].length)) throw new Error('Embedding size mismatch');
        return keys.map((k, i) => [k, vectors[i]]);
    }

    return async function match(phrase) {
        if (active >= 4 || Date.now() < retryAt) return null;
        active++;
        try {
            pending ||= build();
            const entries = await pending;
            const [vector] = await embed([phrase]);
            if (entries[0][1].length !== vector.length) throw new Error('Embedding size changed');
            return nearest(vector, entries, 0.56, 0.055);
        } catch {
            pending = undefined;
            retryAt = Date.now() + 15000;
            return null;
        } finally {
            active--;
        }
    };
}
