// Helpers that turn the catalogue (DashboardContext.productData) into the
// product lists the homepage shows. Pure functions: easy to test and shared by
// the "Suggested", "A pick from each category / brand" and "Products you may
// like" sections.

import { isRealPhoto } from "@/lib/site";

/**
 * Products that can be shown on a homepage card: in stock, priced, and with a
 * real photo. Products without one are skipped, so the next best-stocked
 * product (from the same category or brand, for the "pick from each" rows)
 * takes their place.
 */
export const isShowable = (p) =>
    Boolean(p) && Number(p.totalStock) > 0 && Number(p.startingPrice) > 0 && isRealPhoto(p.image);

const byStockDesc = (a, b) => (Number(b.totalStock) || 0) - (Number(a.totalStock) || 0);

// Best grade a product is available in: A = 3 … D = 0 (other words, e.g. "Open Box", = 1).
const GRADE_SCORE = { A: 3, B: 2, C: 1, D: 0 };
const bestGrade = (p) =>
    Math.max(-1, ...(p.availableConditions || []).map((g) => GRADE_SCORE[String(g).trim().toUpperCase()] ?? 1));
const isLaptop = (p) => /laptop|macbook|notebook/i.test(p.category || "");

/** The best-stocked products (kept for other callers). */
export function topProducts(products = [], count = 4) {
    return products.filter(isShowable).sort(byStockDesc).slice(0, count);
}

/**
 * "Suggested for you": laptops and MacBooks first, in the best grade on offer,
 * then by stock. So the first impression is a good laptop, not the cheapest
 * Grade C monitor. Other categories fill in if there are too few laptops.
 */
export function suggestedProducts(products = [], count = 4) {
    const rank = (a, b) => bestGrade(b) - bestGrade(a) || byStockDesc(a, b);
    const showable = products.filter(isShowable);
    const laptops = showable.filter(isLaptop).sort(rank);
    const others = showable.filter((p) => !isLaptop(p)).sort(rank);
    return [...laptops, ...others].slice(0, count);
}

/** The best-stocked product for each key (category or brand), in the order given. */
export function onePerGroup(products = [], keys = [], field, count = 4) {
    const picks = [];
    for (const key of keys) {
        if (picks.length >= count) break;
        const best = products.filter((p) => p[field] === key && isShowable(p)).sort(byStockDesc)[0];
        if (best) picks.push({ key, product: best });
    }
    return picks;
}

/**
 * "Products you may like": every showable product once, mixed so neighbours
 * come from different categories (one from each category in turn, best-stocked
 * first). Products already shown higher up the page go to the end.
 */
export function feedProducts(products = [], shownIds = []) {
    const shown = new Set(shownIds);
    const groups = new Map();
    for (const p of products.filter(isShowable).sort(byStockDesc)) {
        const key = p.category || "Other";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p);
    }
    const mixed = [];
    const queues = [...groups.values()];
    while (queues.some((q) => q.length)) {
        for (const q of queues) if (q.length) mixed.push(q.shift());
    }
    return [...mixed.filter((p) => !shown.has(p.id)), ...mixed.filter((p) => shown.has(p.id))];
}

/** One representative image per category (the best-stocked product's photo). */
export function categoryImage(products = [], category) {
    const best = products.filter((p) => p.category === category && isRealPhoto(p.image)).sort(byStockDesc)[0];
    return best?.image || null;
}
