import { semanticTerms, combineIntent } from './semantic/match.js';
import { extractIntent, isComputer, preferredOffers, graphicsClass, gamingGraphics } from './searchIntent.js';
import { summarize, selectOffers, gradeOf, cleanRam } from './inventoryOffers.js';

function normalize(value) {
    return String(value ?? '').normalize('NFKC').toLowerCase()
        .replace(/(\d),(?=\d)/g, '$1')
        .replace(/₹|\b(?:rs\.?|inr|rupees?)\b/g, ' ')
        .replace(/\b(rtx|gtx|rx)[ -]?(\d{3,4})(ti|xt|m)?\b/g, '$1 $2 $3')
        .replace(/\bi[- ]([3579])\b/g, 'i$1')
        .replace(/\b(\d+)(?:th|st|nd|rd)?\s*gen(?:eration)?\b/g, 'gen$1')
        .replace(/\bgen(?:eration)?\s+(\d+)\b/g, 'gen$1')
        .replace(/\b(\d+)\s+(gb|tb|k)\b/g, '$1$2')
        .replace(/\b(laptop|desktop|phone|monitor|macbook|notebook)s\b/g, '$1')
        .replace(/लैपटॉप/g, 'laptop')
        .replace(/\bgraphics design\b/g, 'graphic design')
        .replace(/\b(lappy|notebook|laptp)\b/g, 'laptop')
        .replace(/\bsmart\s*phone\b/g, 'phone')
        .replace(/\b(mac|pro|elite|z) book\b/g, '$1book')
        .replace(/\bidea pad\b/g, 'ideapad')
        .replace(/\b(?:delll|del)\b/g, 'dell')
        .replace(/\bthink pad\b/g, 'thinkpad')
        .replace(/\b(\d+(?:\.\d+)?)\s*(?:hazar|hazaar|hajar|thousand)\b/g, '$1k')
        .replace(/\s+/g, ' ').trim();
}

const words = text => text.match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const amount = s => parseFloat(s) * (s.endsWith('k') ? 1000 : 1);
const capacity = (n, unit) => Number(n) * (unit === 'tb' ? 1000 : 1);

export function parseSearch(value) {
    const q = { units: 1, min: 0, max: Infinity, inclusive: true, terms: [] };
    if (value.length > 180) return { ...q, invalid: true };
    const parsed = extractIntent(normalize(value));
    q.intent = parsed.intent;
    let text = parsed.text;
    text = text
        .replace(/\b(?:dedicated|discrete)\s+(?:gpu|graphics(?: card)?)\b/, () => {
            q.dedicated = true;
            return ' ';
        })
        .replace(/\b(rtx|gtx|rx)(?:\s+(\d{3,4})(?:\s+(ti|xt|m))?)?\b/, (_, family, number, suffix) => {
            q.gpu = [family, number, suffix].filter(Boolean);
            return ' ';
        })
        .replace(/\b(\d+(?:\.\d+)?k?)\s+(?:ke andar|tak|or less)\b/g, 'max $1')
        .replace(/\b(\d+(?:\.\d+)?k?)\s+se (?:kam|kum)\b/g, 'under $1')
        .replace(/\b(?:between )?(\d+k?)\s*(?:to|and|-)\s*(\d+k?)\b/g, (all, a, b) => {
            if (amount(b) < 1000) return all;
            q.min = amount(a + (b.endsWith('k') && !a.endsWith('k') && +a < 1000 ? 'k' : ''));
            q.max = amount(b);
            return ' ';
        })
        .replace(/\b(under|below|less than|upto|up to|max|budget|minimum|above|over)\s*(\d+(?:\.\d+)?k?)\b/, (_, op, n) => {
            if (['minimum', 'above', 'over'].includes(op)) {
                q.min = amount(n);
                q.strictMin = op !== 'minimum';
            } else {
                q.max = amount(n);
                q.inclusive = !['under', 'below', 'less than'].includes(op);
            }
            return ' ';
        })
        .replace(/\b(\d+(?:\.\d+)?k)\b/, (_, n) => { q.max = Math.min(q.max, amount(n)); return ' '; })
        .replace(/^(\d{1,3})\s+(?=laptop\b|monitor\b|desktop\b|macbook\b|phone\b)/, '$1 pcs ')
        .replace(/\b(\d+)\s*(?:pcs?|pieces?|units?|qty)\b/, (_, n) => { q.units = Number(n); return ' '; })
        .replace(/\b(?:grade[ -]*([abcd])|([abcd])[ -]+grade|open[ -]?box)\b/, (_, a, b) => {
            q.grade = gradeOf(a || b || 'open box');
            return ' ';
        })
        .replace(/\b(\d{1,2})\s*\/\s*(\d+)(gb|tb)?\b/, (_, ram, size, unit) => {
            q.ram = Number(ram);
            q.storage = capacity(size, unit);
            return ' ';
        })
        .replace(/\b(?:ram\s+(\d+)(?:gb)?|(\d+)(?:gb)?\s*ram)\b/, (_, a, b) => {
            q.ram = Number(a || b);
            return ' ';
        })
        .replace(/\b(ssd|hdd|emmc)\s+(\d+(?:gb|tb)?)\b/, '$2 $1')
        .replace(/\b(4|8|12|16|24|32|48|64)gb\s+(ssd|hdd)\b/, (_, n, type) => {
            q.ram = Number(n);
            q.drive = type;
            return ' ';
        })
        .replace(/\b(\d+)(gb|tb)?\s*(ssd|hdd|emmc)\b/, (_, n, unit, type) => {
            q.storage = capacity(n, unit);
            q.drive = type;
            return ' ';
        })
        .replace(/\b(\d+)(gb|tb)\b/g, (_, n, unit) => {
            const size = capacity(n, unit);
            if (size <= 64 && !q.ram) q.ram = size;
            else q.storage = size;
            return ' ';
        })
        .replace(/\b(ssd|hdd|emmc)\b/, type => { q.drive = type; return ' '; })
        .replace(/\b(?:ke liye|mujhe|chahiye|ka|ke|ki|mein|me|with|for|please|buy|show|refurbished|pre owned)\b/g, ' ');
    q.terms = [...new Set(words(text))];
    const inferred = semanticTerms(q.terms);
    if (inferred) {
        q.intent = combineIntent(q.intent, inferred.intent);
        q.terms = inferred.terms;
    }
    // Strip articles only after grade expressions (including Grade A) are parsed.
    if (q.intent) q.terms = q.terms.filter(t => t !== 'a');
    q.cpu = q.terms.find(t => /^i[3579]$/.test(t));
    q.generation = q.terms.find(t => /^gen\d+$/.test(t));
    q.invalid = !Number.isSafeInteger(q.units) || q.units < 1 || q.min > q.max || q.terms.length > 24;
    return q;
}

// One insertion, deletion, substitution or adjacent transposition. Numeric
// identifiers and CPU generations must never be silently corrected.
function near(a, b) {
    if (a.length < 4 || Math.abs(a.length - b.length) > 1 || !/^[a-z]+$/.test(a) || !/^[a-z]+$/.test(b)) return false;
    if (a.length > b.length) return near(b, a);
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
    return a.slice(i + 1) === b.slice(i + 1) ||
        (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

const index = new WeakMap();
function documentFor(product) {
    if (index.has(product)) return index.get(product);
    const title = normalize(product.model);
    const model = new Set(words(title));
    const brand = normalize(product.brand);
    const common = new Set([...model, ...words(normalize([brand, product.category, product.model_code].join(' ')))]);
    if (common.has('macbook')) common.add('laptop');
    const rows = product.offers.map(offer => {
        const tokens = new Set([...common, ...words(normalize([offer.processor, offer.cpuFamily,
            offer.gpu, offer.os, offer.color, offer.display, offer.ram, offer.storage].join(' ')))]);
        if (offer.cpuGeneration) tokens.add('gen' + offer.cpuGeneration);
        return { offer, tokens };
    });
    const doc = { rows, brand, model, title };
    index.set(product, doc);
    return doc;
}

function eligible(o, q) {
    if ((q.gpu || q.dedicated) && /\b(?:without|missing|faulty|not working|no gpu)\b/i.test(o.gpu)) return false;
    if (q.dedicated && !gamingGraphics(o.gpu) && graphicsClass(o.gpu) !== 'dedicated') return false;
    if (q.gpu) {
        const listed = ' ' + words(normalize(o.gpu)).join(' ') + ' ';
        if (!listed.includes(' ' + q.gpu.join(' ') + ' ')) return false;
    }
    if (o.stock < q.units || o.price < q.min || (q.strictMin && o.price === q.min) ||
        o.price > q.max || (!q.inclusive && o.price === q.max)) return false;
    // A shared marketing title must not override a known variant specification.
    if (q.cpu && o.cpuFamily && o.cpuFamily !== q.cpu) return false;
    if (q.generation && o.cpuGeneration && q.generation !== 'gen' + o.cpuGeneration) return false;
    if (q.grade && o.condition !== q.grade) return false;
    if (q.ram != null && o.ramGB !== q.ram) return false;
    if (q.storage != null || q.drive) {
        return o.drives?.some(d => (q.storage == null || d.capacityGB === q.storage) &&
            (!q.drive || d.type?.toLowerCase() === q.drive));
    }
    return true;
}

// Generic category words carry the same weight whether they occur in
// the title or only in the category field. Preserve exact model priority.
const categoryWords = new Set(['laptop', 'desktop', 'macbook', 'phone', 'monitor']);

function relevance(doc, tokens, q, suggest) {
    const specific = q.terms.some(term => !categoryWords.has(term));
    let score = specific && doc.title === q.terms.join(' ') ? 500 : 0;
    for (const term of q.terms) {
        if (tokens.has(term)) {
            score += categoryWords.has(term) ? 15 : doc.model.has(term) ? 40 : doc.brand === term ? 25 : 15;
        } else if (suggest && term === q.terms.at(-1) && [...tokens].some(t => t.startsWith(term))) {
            score += 6;
        } else if ([...tokens].some(t => near(term, t))) {
            score += 1;
        } else return -1;
    }
    return score;
}

export function searchCandidates(products, value, suggest = false) {
    if (!value.trim()) return products;
    const q = parseSearch(value);
    if (q.invalid) return [];
    const results = [];
    for (const p of products) {
        if (!p.offers?.length || (q.intent && !isComputer(p))) continue;
        const doc = documentFor(p);
        let best = -1;
        const matching = [];
        for (const { offer, tokens } of doc.rows) {
            if (!eligible(offer, q)) continue;
            const score = relevance(doc, tokens, q, suggest);
            if (score < 0) continue;
            best = Math.max(best, score);
            matching.push(offer);
        }
        if (matching.length) results.push({ score: best, product: summarize(p, matching) });
    }
    return results.sort((a, b) => b.score - a.score || b.product.totalStock - a.product.totalStock)
        .map(hit => hit.product);
}

export function rankMatches(products, intent) {
    if (!intent) return products;
    return products.map(p => {
        const { selected, points, reasons, qualified } = preferredOffers(p.offers, intent, p.model);
        const product = summarize(p, selected);
        if (intent.gaming) product.graphicsLabel = selected[0].gpu || 'GPU not listed';
        return { points, product: { ...product, fit: { points, reasons, qualified } } };
    }).sort((a, b) => Number(b.product.fit.qualified) - Number(a.product.fit.qualified) || b.points - a.points || a.product.startingPrice - b.product.startingPrice)
        .map(hit => hit.product);
}

export function searchProducts(products, value, suggest = false) {
    return rankMatches(searchCandidates(products, value, suggest), parseSearch(value).intent);
}

export function searchUrl(path, params, term) {
    const next = new URLSearchParams(path === '/products' ? params.toString() : '');
    if (term.trim()) next.set('search', term.trim());
    else next.delete('search');
    return '/products' + (next.size ? '?' + next.toString() : '');
}

export function suggestions(products, term, params) {
    if (!term.trim()) return [];
    const filters = { search: '', category: params.getAll('category'), brand: params.getAll('brand'),
        grade: params.getAll('grade').map(gradeOf), ram: params.getAll('ram').map(cleanRam),
        price: params.getAll('price') };
    const matches = searchCandidates(products, term, true).map(p => selectOffers(p, filters)).filter(Boolean);
    return rankMatches(matches, parseSearch(term).intent).slice(0, 5);
}
