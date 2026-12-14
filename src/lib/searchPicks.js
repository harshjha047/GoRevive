import { searchCandidates } from './productSearch.js';
import { selectOffers } from './inventoryOffers.js';

// Award a label only to its actual winner. Avoid duplicate cards or promoting
// a runner-up when a single model wins more than one comparison.
export function splitPicks(products) {
    const eligible = products.filter(p => p.fit?.qualified && p.startingPrice > 0);
    if (!eligible.length) return { picks: [], rest: products };
    const best = eligible[0];
    const value = eligible.reduce((a, b) =>
        b.fit.points / b.startingPrice > a.fit.points / a.startingPrice ? b : a);
    const budget = eligible.reduce((a, b) => b.startingPrice < a.startingPrice ? b : a);
    const picks = [];
    const used = new Map();
    function pick(product, badge, detail) {
        if (used.has(product.id)) {
            const prior = used.get(product.id);
            prior.badges.push(badge);
            prior.detail += ' · ' + detail;
            return;
        }
        const pick = { ...product, badges: [badge], detail };
        used.set(product.id, pick);
        picks.push(pick);
    }
    pick(best, 'Best Match', 'Highest ranked for your use');
    if (eligible.length > 1) {
        pick(value, 'Best Value', 'Highest fit score per rupee');
        pick(budget, 'Budget Pick', 'Lowest price meeting the suggested specs');
    }
    return { picks, rest: products.filter(p => !used.has(p.id)) };
}

const fields = { price: 'price', brand: 'brand', category: 'category', grade: 'grade', ram: 'RAM' };

// Only propose a single, explicit edit after zero matches. The original
// query and its filters stay in force until the shopper accepts the edit.
export function alternatives(products, filters, candidates) {
    const options = [];
    const facets = { ...filters, search: '' };
    for (const [key, name] of Object.entries(fields)) {
        if (!filters[key].length) continue;
        const count = candidates.filter(p => selectOffers(p, facets, key)).length;
        if (count) options.push({ key, value: [], label: 'Remove ' + name + ' filter', count });
    }
    const limit = /\b(?:under|below|up to|upto|max|budget|less than)\s*(?:₹|inr|rs\.?)?\s*\d[\d,]*(?:\.\d+)?\s*k?\b/i;
    const query = filters.search;
    const match = limit.exec(query);
    if (match) {
        const replace = replacement => query.slice(0, match.index) + replacement + query.slice(match.index + match[0].length);
        const wider = searchCandidates(products, replace(' ').trim())
            .map(p => selectOffers(p, facets)).filter(Boolean);
        const min = wider.reduce((price, p) => Math.min(price, p.startingPrice), Infinity);
        if (Number.isFinite(min) && min > 0) {
            const cap = Math.ceil(min);
            const value = replace('up to ' + cap + ' ').trim();
            const count = searchCandidates(products, value).filter(p => selectOffers(p, facets)).length;
            if (count) options.unshift({ key: 'search', value, count,
                label: 'Change limit to ₹' + cap.toLocaleString('en-IN') + ' per unit' });
        }
    }
    return options.slice(0, 3);
}
