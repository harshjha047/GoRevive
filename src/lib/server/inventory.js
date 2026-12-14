import 'server-only';
import { addOffer, cleanRam, cleanStorage, gradeOf, summarize } from '../inventoryOffers.js';
import { phpPost, isTrue } from './php';
import { cached } from './cache';
import { slugify } from '@/lib/slug';
import { imageUrl } from '@/lib/site';

export { cleanStorage };

const ASC_CODE = process.env.PHP_ASC_CODE || 'GRWHDL001';
const INVENTORY_TTL_MS = Number(process.env.INVENTORY_CACHE_MS || 60000);


const tierOf = (tier) => (tier === 'retailer' ? 'retailer' : 'customer');

function money(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return 0;
    const str = String(value).trim();
    if (!/^\d+(?:\.\d+)?$/.test(str)) return 0;
    const n = Number(str);
    return Number.isFinite(n) && n > 0 ? n : 0;
}

export const priceFor = (item, tier = 'customer') =>
    money(tierOf(tier) === 'retailer' ? item?.Ret_Price : item?.Cust_Price);

export const unitPrice = (item) => priceFor(item, 'customer');
const realMrp = (item) => money(item?.MRP);

function serial(value) {
    if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? String(value) : '';
    if (typeof value !== 'string') return '';
    const id = value.trim();
    return /^(?:0+|n\/?a|null|undefined|-)$/i.test(id) ? '' : id;
}

const serialOf = (row) => serial(row.imei1) || serial(row.imei);

// The cart allocates exactly one item per serial. A repeated lot quantity
// cannot multiply a serial. An omitted quantity on the in-stock feed is one.
function stockOf(row) {
    if (!serialOf(row)) return 0;
    if (row.Stock_Qty == null) return 1;
    if (!['string', 'number'].includes(typeof row.Stock_Qty)) return 0;
    const qty = String(row.Stock_Qty).trim();
    return /^\d+(?:\.0+)?$/.test(qty) && Number.isSafeInteger(Number(qty)) && Number(qty) > 0 ? 1 : 0;
}

const EMPTY_FILTERS = {
    model_code: '', stock_type: '', imei: '', brand_id: '', phone_version: '', hot_deals: '',
    color: '', memory: '', model_name: '', user_type_app: '', search: '', price: '',
};

export function getRawInventory() {
    return cached('inventory:raw', INVENTORY_TTL_MS, async () => {
        const payload = await phpPost('getStock_IMEI.php', { asc_code: ASC_CODE, ...EMPTY_FILTERS });
        if (!isTrue(payload) || !Array.isArray(payload?.data)) {
            throw new Error('Inventory fetch failed');
        }
        return payload.data.filter(row => row && typeof row === 'object');
    });
}

function deriveProcessor(item) {
    const processor = String(item.processor ?? '').trim();
    if (processor && !/^(n\/?a|-)$/i.test(processor)) return processor;
    const match = String(item.model || '').match(/\b(?:Intel )?Core i[3579](?:-\d{4,5}[a-z]*| \d{1,2}(?:st|nd|rd|th)? Gen\b)?|\b(?:AMD )?Ryzen [3579](?: \d{4}\w*)?/i);
    return match?.[0] || '';
}

export function toUnit(item, tier = 'customer') {
    const price = priceFor(item, tier);
    const mrp = realMrp(item);
    const id = serialOf(item);
    return {
        id,
        serialNumber: id,
        model_code: item.model_code,
        model: item.common_model || item.model,
        brand: item.brand,
        category: item.product_category,
        image: imageUrl(item.Original_image1),
        secondaryImage: imageUrl(item.Original_image2),
        condition: gradeOf(item.Stock_Type),
        price,
        mrp,
        stock: stockOf(item),
        hsn_code: item.hsn_code || '',
        seller_cod: item.seller_cod || ASC_CODE,
        specs: {
            processor: deriveProcessor(item),
            ram: cleanRam(item.memory_ram),
            storage: cleanStorage(item.internal_storage),
            display: item.display_size || '',
            os: String(item.product_category || '').toLowerCase() === 'monitor' ? '' : item.operating_system || '',
            color: item.color || '',
            gpu: item.gpu || '',
            battery: item.battary || '',
        },
    };
}

const LAPTOP_NAME = /\b(laptop|notebook|macbook|thinkpad|elitebook|probook|zbook|latitude|inspiron|ideapad|vostro|chromebook|vivobook|zenbook|travelmate)\b/i;

export async function getCartCategoryResolver() {
    const raw = await getRawInventory().catch(() => []);
    const byId = new Map();
    const byModelCode = new Map();
    for (const item of raw) {
        if (!item.product_category) continue;
        if (serialOf(item)) byId.set(serialOf(item), item.product_category);
        if (item.model_code && !byModelCode.has(String(item.model_code))) byModelCode.set(String(item.model_code), item.product_category);
    }
    return (line) =>
        byId.get(String(line.productId)) ||
        byModelCode.get(String(line.model_code)) ||
        (LAPTOP_NAME.test(String(line.productName || '')) ? 'Laptop' : '');
}

// Derived data follows the exact raw snapshot, without a second TTL.
const snapshots = new WeakMap();

async function inventory(tier) {
    tier = tierOf(tier);
    const raw = await getRawInventory();
    if (!snapshots.has(raw)) snapshots.set(raw, new Map());
    const tiers = snapshots.get(raw);
    if (tiers.has(tier)) return tiers.get(tier);

    const units = new Map();
    const seen = new Map();
    const slugs = new Map();
    const used = new Set();
    for (const item of raw) {
        const key = item.model;
        // Reserve URLs before price filtering so both tiers share links.
        if (typeof key === 'string' && key.trim() && !slugs.has(key)) {
            const base = slugify(item.common_model || key) || slugify(key) || 'product';
            let slug = base;
            let suffix = used.size;
            while (used.has(slug)) slug = `${base}-${suffix++}`;
            used.add(slug);
            slugs.set(key, slug);
        }
        const id = serialOf(item);
        if (!id) continue;
        const unit = toUnit(item, tier);
        const signature = JSON.stringify([key, unit, item.seller_cod, item.purchase_price]);
        if (seen.has(id)) {
            // Conflicting duplicates are unsafe to sell, regardless of row order.
            if (seen.get(id) !== signature) units.delete(id);
            continue;
        }
        seen.set(id, signature);
        if (slugs.has(key) && unit.stock && unit.price) units.set(id, { unit, raw: item });
    }

    const models = new Map();
    for (const { unit, raw: item } of units.values()) {
        const id = item.model;
        if (!models.has(id)) {
            models.set(id, {
                bundle: {
                    id, slug: slugs.get(id), model_code: unit.model_code || '',
                    model: unit.model, category: unit.category, brand: unit.brand,
                    image: unit.image, secondaryImage: unit.secondaryImage,
                    updatedAt: item.updated_at || item.entry_date || null,
                },
                offers: new Map(), units: [],
            });
        }
        const group = models.get(id);
        group.units.push(unit);
        addOffer(group.offers, unit);
    }
    const bundles = Array.from(models.values(), group => summarize(group.bundle, [...group.offers.values()]));
    const result = { bundles, models, units };
    tiers.set(tier, result);
    return result;
}

export async function getProductBundles(tier = 'customer') {
    return (await inventory(tier)).bundles;
}

/** Find a bundle by its slug, or by the old model-name URL (for redirects). */
export async function findBundle(param, tier = 'customer') {
    const bundles = await getProductBundles(tier);
    const decoded = decodeURIComponent(param || '');
    return (
        bundles.find((b) => b.slug === decoded) ||
        bundles.find((b) => b.id === decoded || b.model === decoded) ||
        bundles.find((b) => b.slug === slugify(decoded)) ||
        null
    );
}

/** All serialized units for one model. */
export async function getUnitsForModel(modelKey, tier = 'customer') {
    const { models, units } = await inventory(tier);
    if (models.has(modelKey)) return [...models.get(modelKey).units];
    if (!modelKey) return [];
    return [...units.values()]
        .filter(({ raw }) => raw.model_code === modelKey || raw.common_model === modelKey)
        .map(({ unit }) => unit);
}

/**
 * Look up in-stock units by serial/IMEI.
 * Returns a Map of id -> { unit, raw } (ids not in stock are absent).
 * `raw` includes purchase_price: server-side only, never send it to the browser.
 */
export async function getUnitsByIds(ids, tier = 'customer') {
    const { units } = await inventory(tier);
    const found = new Map();
    for (const id of ids.map(String)) {
        if (units.has(id)) found.set(id, units.get(id));
    }
    return found;
}
