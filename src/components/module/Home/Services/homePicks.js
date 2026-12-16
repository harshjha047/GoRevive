// Helpers that turn the catalogue (DashboardContext.productData) into the
// small product lists the homepage shows. Pure functions: easy to test and
// shared by the "Suggested", "Shop by category" and "Shop by brand" sections.

/** Products that can be shown on a card: in stock and with a price. */
const isShowable = (p) => p && Number(p.totalStock) > 0 && Number(p.startingPrice) > 0;

const byStockDesc = (a, b) => (Number(b.totalStock) || 0) - (Number(a.totalStock) || 0);

/** The best-stocked products, for "Suggested for you". */
export function topProducts(products = [], count = 4) {
    return products.filter(isShowable).sort(byStockDesc).slice(0, count);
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

/** One representative image per category (the best-stocked product's photo). */
export function categoryImage(products = [], category) {
    const best = products.filter((p) => p.category === category && p.image).sort(byStockDesc)[0];
    return best?.image || null;
}
