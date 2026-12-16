import { matchesAnySlot } from './priceSlots.js';

const capacity = (s) => s.replace(/\b(\d+)\s*(gb|tb)\b/gi, (_, n, unit) => n + unit.toUpperCase());
const text = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
const spec = (value) => /^(?:n\/?a|null|-)$/i.test(text(value)) ? '' : capacity(text(value));

export const cleanRam = (value) => spec(value).replace(/\bddr\s*(\d)\b/gi, 'DDR$1');
export const cleanStorage = (value) => text(value).replace(/\bn\/a\b/gi, '')
    .split(/[+/]/).map(spec).filter(Boolean).join(' + ');

export function gradeOf(value) {
    const grade = text(value);
    const letter = /^(?:grade[ -]*)?([a-d])$/i.exec(grade);
    if (letter) return letter[1].toUpperCase();
    return /^open[ -]?box$/i.test(grade) ? 'OPEN BOX' : grade || 'Standard';
}

// Use only explicit capacities. Preserve distinct drives rather than
// treating 1TB HDD + 256GB SSD as one large SSD.
function structuredSpecs(ram, storage, processor) {
    const memory = /^(\d+)GB\b/i.exec(ram);
    const drives = storage.split(' + ').flatMap(part => {
        const size = /\b(\d+)(GB|TB)\b/i.exec(part);
        if (!size) return [];
        const type = /\b(SSD|HDD|eMMC)\b/i.exec(part);
        return [{ capacityGB: Number(size[1]) * (size[2].toUpperCase() === 'TB' ? 1000 : 1),
            type: type?.[1].toUpperCase() || null }];
    });
    const cpu = /\b(i[3579]|Ryzen [3579]|M[1-9](?: Pro| Max| Ultra)?)\b/i.exec(processor);
    const gen = /\b(\d{1,2})(?:st|nd|rd|th)?\s*gen(?:eration)?\b/i.exec(processor) ||
        /\bgen\s*(\d{1,2})\b/i.exec(processor);
    return {
        ramGB: memory ? Number(memory[1]) : null,
        drives,
        cpuFamily: cpu?.[1].toLowerCase() || null,
        cpuGeneration: gen ? Number(gen[1]) : null,
    };
}

// Each offer is an aggregate of identical, purchasable units. Never serialize
// CRM rows, serial numbers, purchase costs or prices for another tier here.
export function addOffer(groups, unit) {
    const { condition, price, mrp, specs } = unit;
    const { ram, storage, processor, gpu, display, color, os, battery } = specs;
    const key = JSON.stringify([condition, price, mrp, ram, storage, processor, gpu, display, color, os, battery, unit.model_code]);
    const existing = groups.get(key);
    if (existing) existing.stock++;
    else groups.set(key, {
        condition, price, mrp, ram, storage, processor, gpu, display, color, os, battery, stock: 1,
        configuration: unit.configuration, model_code: unit.model_code || '',
        ...structuredSpecs(ram, storage, processor),
    });
}

export function summarize(bundle, offers) {
    if (!offers.length) return null;
    const first = offers.reduce((a, b) => b.price < a.price ? b : a);
    return {
        ...bundle, offers,
        configuration: first.configuration, processor: first.processor,
        model_code: offers.every(o => o.model_code === first.model_code) ? first.model_code : '',
        baseSpecs: { ram: first.ram, storage: first.storage },
        startingPrice: first.price,
        mrp: first.mrp,
        totalStock: offers.reduce((sum, offer) => sum + offer.stock, 0),
        availableConditions: [...new Set(offers.map(o => o.condition))].sort(),
    };
}

// Ignore only the facet being counted. Count each model once per option.
export function selectOffers(product, filters, except) {
    const term = filters.search.toLowerCase();
    if (term && ![product.model, product.brand, product.category].join(' ').toLowerCase().includes(term)) return null;
    if (except !== 'category' && filters.category.length && !filters.category.includes(product.category)) return null;
    if (except !== 'brand' && filters.brand.length && !filters.brand.includes(product.brand)) return null;
    const offers = product.offers;
    if (!offers?.length) return null;
    const selected = offers.filter(o =>
        (except === 'price' || !filters.price.length || matchesAnySlot(o.price, filters.price)) &&
        (except === 'grade' || !filters.grade.length || filters.grade.includes(o.condition)) &&
        (except === 'ram' || !filters.ram.length || filters.ram.includes(o.ram)));
    return selected.length === offers.length ? product : summarize(product, selected);
}
