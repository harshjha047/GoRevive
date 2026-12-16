import { parseSearch } from './productSearch.js';

// The browser transmits a small controlled vocabulary, never the typed string.
// Enforce the same vocabulary independently at ingestion.
const vocabulary = new Set(('dell hp acer asus apple lenovo microsoft zebronics samsung realme xiaomi intel amd ' +
    'latitude inspiron precision thinkpad ideapad probook elitebook zbook macbook surface laptop monitor desktop phone tiny ' +
    'coding study office editing gaming i3 i5 i7 i9 m1 m2 m3 m4 ryzen ssd hdd nvme touch ' +
    'grade-a grade-b grade-c grade-d open-box bulk other under-20k under-30k under-40k under-50k over-50k')
    .split(' '));
for (const size of [4, 8, 12, 16, 24, 32, 64, 128, 256, 512, 1000, 2000]) vocabulary.add(size + 'gb');
for (let i = 1; i <= 14; i++) vocabulary.add('gen' + i);

export function topics(term) {
    const q = parseSearch(term);
    const tags = q.terms.filter(t => vocabulary.has(t));
    if (q.intent) tags.push(...q.intent.name.toLowerCase().split(' ').filter(t => vocabulary.has(t)));
    if (q.grade) tags.push(q.grade === 'OPEN BOX' ? 'open-box' : 'grade-' + q.grade.toLowerCase());
    if (q.drive) tags.push(q.drive);
    if (q.units > 1) tags.push('bulk');
    for (const size of [q.ram, q.storage]) if (vocabulary.has(size + 'gb')) tags.push(size + 'gb');
    if (Number.isFinite(q.max)) {
        const cap = [20, 30, 40, 50].find(n => q.max <= n * 1000);
        tags.push(cap ? 'under-' + cap + 'k' : 'over-50k');
    }
    return tags.length ? [...new Set(tags)].sort().slice(0, 12) : ['other'];
}

export const validId = s => typeof s === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(s);
const sources = ['grid', 'pick', 'suggestion'];
const changes = ['price', 'brand', 'grade', 'ram', 'category', 'search'];

export function validateEvent(body) {
    if (!body || !validId(body.view) || !['results', 'click', 'alternative'].includes(body.kind)) return null;
    const { view, kind, count, tags, source, slug, position, change } = body;
    if (!Number.isInteger(count) || count < 0 || count > 100000 ||
        !Array.isArray(tags) || !tags.length || tags.length > 12 || !tags.every(t => vocabulary.has(t))) return null;
    const event = { view, kind, count, topic: [...new Set(tags)].sort().join(' ') };
    if (kind === 'click') {
        if (!sources.includes(source) || !Number.isInteger(position) || position < 1 || position > count ||
            typeof slug !== 'string' || !/^[a-z0-9-]{1,110}$/.test(slug)) return null;
        return { ...event, source, slug, position };
    }
    if (kind === 'alternative') {
        if (count !== 0 || !changes.includes(change)) return null;
        return { ...event, change };
    }
    return event;
}
