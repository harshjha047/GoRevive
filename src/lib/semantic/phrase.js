import { profile } from './match.js';
import { parseSearch, searchCandidates } from '../productSearch.js';
import { selectOffers } from '../inventoryOffers.js';

// Every replacement must resolve through the normal deterministic search.
const aliases = new Map(Object.entries({
    cad: 'AutoCAD', design: 'graphic design', render: '3D rendering', trading: 'trading',
    virtualization: 'virtual machines', ml: 'machine learning', development: 'coding',
    analysis: 'data analysis', audio: 'music production', media: 'watching movies', business: 'office', education: 'study', video: 'video editing', play: 'gaming',
}));

const reserved = /\b(?:grade|under|below|over|above|upto|maximum|minimum|max|min|budget|cheap|price|rupees|inr|rs|qty|pcs|units?|pieces?|box|brand|model|ram|gb|tb|storage|ssd|hdd|nvme|processor|cpu|gpu|graphics|memory|dedicated|intel|ryzen|amd|nvidia|radeon|rtx|gtx|touch|display|screen|battery|inch|windows|macos|linux|apple|dell|lenovo|hp|acer|asus|microsoft|macbook|laptop|monitor|desktop|phone|keyboard|mouse|black|silver|white|without|except|not|and|or)\b/i;

export function validPhrase(text) {
    return typeof text === 'string' && text.length >= 4 && text.length <= 90 &&
        /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+){0,11}$/u.test(text) && !reserved.test(text);
}

export function workloadPhrase(query, products) {
    if (!query || query.length > 180 || parseSearch(query).invalid) return null;
    // Only an isolated, unrecognised trailing activity is eligible for a hint.
    const match = /^(.+\bfor\s+)(.+)$/i.exec(query.trim());
    if (!match || !/\b(?:laptops?|desktops?|macbooks?|notebooks?|workstations?)\b/i.test(match[1])) return null;
    const phrase = match[2].toLowerCase().trim().replace(/\s+/g, ' ');
    if (!validPhrase(phrase) || parseSearch(phrase).intent) return null;
    const tokens = new Set(phrase.split(' '));
    const named = products.some(p => [p.brand, p.model_code, p.model].join(' ').toLowerCase()
        .split(/[^a-z0-9]+/).some(t => t.length > 2 && tokens.has(t)));
    return named ? null : { prefix: match[1], phrase };
}

export function suggestionFor(key, request, products, filters) {
    if (!request || !aliases.has(key)) return null;
    const value = request.prefix + aliases.get(key);
    const matches = searchCandidates(products, value).filter(p => selectOffers(p, { ...filters, search: '' }));
    return matches.length ? { value, name: profile(key).name, count: matches.length } : null;
}
