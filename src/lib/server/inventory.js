import 'server-only';
import { createHash } from 'node:crypto';
import { addOffer, cleanRam, cleanStorage, gradeOf, summarize } from '../inventoryOffers.js';
import { phpPost, isTrue } from './php';
import { cached } from './cache';
import { slugify } from '@/lib/slug';
import { photoUrl } from '@/lib/site';

export { cleanStorage };

const ASC_CODE = process.env.PHP_ASC_CODE || 'GRWHDL001';
const INVENTORY_TTL_MS = Number(process.env.INVENTORY_CACHE_MS || 60000);
// After the TTL, keep showing the last stock list for up to this long while a
// fresh one loads in the background (no page waits for the stock server).
const INVENTORY_STALE_MS = Number(process.env.INVENTORY_STALE_MS || 5 * 60000);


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
    }, INVENTORY_STALE_MS);
}

const clean = v => String(v ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
const field = v => /^(?:n\/?a|unknown|null|undefined|0|[-/]+)$/i.test(clean(v)) ? '' : clean(v);
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 24);

function deriveProcessor(item) {
    const primary = [field(item.cpu_core), field(item.processor)]
        .find(v => v && !/^(?:intel|amd|apple)$/i.test(v));
    const pattern = /\b(?:(?:Intel[ -]+)?(?:Core[ -]+)?i[3579](?:-\d{4,5}[a-z]*)?|(?:AMD[ -]+)?Ryzen[ -]+[3579](?: \d{4}\w*)?|(?:Apple )?M[1-9](?: Pro| Max| Ultra)?)\b/i;
    const names = [item.model_name, item.common_model, item.model].map(field);
    const candidates = names.filter(name => pattern.test(name));
    // A conflicting marketing title is not reliable CPU evidence.
    const families = new Set(candidates.map(name => name.match(pattern)[0].toLowerCase()
        .replace(/^(?:intel[ -]+)?(?:core[ -]+)?(i[3579]).*$/, '$1')));
    const evidence = primary || (families.size === 1 ? candidates[0] : '') || '';
    const cpu = primary || evidence.match(pattern)?.[0] || '';
    const gen = field(item.cpu_gen);
    const number = /^(\d{1,2})(?:(?:st|nd|rd|th)?\s*gen(?:eration)?)?$/i.exec(gen)?.[1];
    const generation = number ? 'Gen ' + Number(number) : gen ||
        evidence.match(/\b(?:\d{1,2}(?:st|nd|rd|th)?\s*gen(?:eration)?|gen\s*\d{1,2})\b/i)?.[0];
    const parts = [cpu.replace(/\b(?:\d{1,2}(?:st|nd|rd|th)?\s*gen(?:eration)?|gen\s*\d{1,2})\b/ig, '').trim()];
    const sku = field(item.cpu_numb);
    const family = /\bi[3579]\b/i.exec(cpu)?.[0];
    if (sku && !cpu.toLowerCase().includes(sku.toLowerCase()) &&
        !(family && /\bi[3579]\b/i.test(sku) && !sku.toLowerCase().includes(family.toLowerCase()))) parts.push(sku);
    if (generation) parts.push(generation);
    return parts.filter(Boolean).join(' ');
}

// Identify families independently of row order, tier and marketing text.
function catalogue(raw) {
    const families = new Map();
    const byRow = new Map();
    for (const row of raw) {
        const name = typeof row.model === 'string' && field(row.model);
        if (!name) continue;
        const key = JSON.stringify([name, clean(row.brand), clean(row.product_category)].map(x => x.toUpperCase()));
        if (!families.has(key)) families.set(key, { key, name, aliases: new Set() });
        const family = families.get(key);
        if (name < family.name) family.name = name;
        for (const alias of [row.common_model, row.model]) {
            if (alias) family.aliases.add(clean(alias));
        }
        byRow.set(row, family);
    }
    const names = new Set(), slugs = new Set();
    for (const key of [...families.keys()].sort()) {
        const family = families.get(key);
        const base = slugify(family.name) || 'product';
        family.id = family.name;
        family.slug = base;
        if (names.has(family.id)) family.id += ' ' + digest(key);
        if (slugs.has(base)) family.slug += '-' + digest(key).slice(0, 12);
        names.add(family.id);
        slugs.add(family.slug);
    }
    return byRow;
}

export function toUnit(item, tier = 'customer') {
    const price = priceFor(item, tier);
    const mrp = realMrp(item);
    const id = serialOf(item);
    const memory = clean(item.memory).match(/^(\d+\s*GB(?:\s+DDR\d)?)\s*\/(.+)$/i);
    return {
        id,
        serialNumber: id,
        model_code: item.model_code,
        model: clean(item.model),
        brand: item.brand,
        category: item.product_category,
        image: photoUrl(item.Original_image1),
        secondaryImage: photoUrl(item.Original_image2),
        condition: gradeOf(item.Stock_Type),
        price,
        mrp,
        stock: stockOf(item),
        hsn_code: item.hsn_code || '',
        seller_cod: item.seller_cod || ASC_CODE,
        specs: {
            processor: deriveProcessor(item),
            ram: cleanRam(field(item.memory_ram) || memory?.[1]),
            storage: cleanStorage(field(item.internal_storage) || memory?.[2]),
            display: field(item.display_size),
            os: String(item.product_category || '').toLowerCase() === 'monitor' ? '' : field(item.operating_system),
            color: field(item.color),
            gpu: field(item.gpu),
            battery: field(item.battary),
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
    const families = catalogue(raw);
    for (const item of raw) {
        const key = families.get(item)?.id;
        const id = serialOf(item);
        if (!id) continue;
        const unit = toUnit(item, tier);
        // Keep the same physical unit across pricing tiers. Changes to its
        // hardware, seller or grade invalidate the guest selection.
        unit.guestRef = digest(['guest-v1', unit.seller_cod, id, key, unit.model_code, unit.condition, unit.specs]);
        unit.configuration = digest([key, unit.model_code, unit.condition, unit.price, unit.specs]);
        const signature = JSON.stringify([key, unit, item.seller_cod, item.purchase_price]);
        if (seen.has(id)) {
            // Conflicting duplicates are unsafe to sell, regardless of row order.
            if (seen.get(id) !== signature) units.delete(id);
            continue;
        }
        seen.set(id, signature);
        if (key && unit.stock && unit.price) units.set(id, { unit, raw: item });
    }

    const models = new Map();
    for (const { unit, raw: item } of units.values()) {
        const { id, slug, name, aliases } = families.get(item);
        if (!models.has(id)) {
            models.set(id, {
                bundle: {
                    id, slug,
                    model: name, category: unit.category, brand: unit.brand,
                    image: unit.image, secondaryImage: unit.secondaryImage,
                    updatedAt: item.updated_at || item.entry_date || null,
                },
                aliases, offers: new Map(), units: [],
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
    const { bundles, models, units } = await inventory(tier);
    const decoded = decodeURIComponent(param || '');
    const direct = bundles.find(b => b.slug === decoded) ||
        bundles.find(b => b.id === decoded || b.model === decoded) ||
        bundles.find(b => b.slug === slugify(decoded));
    if (direct) return direct;
    const legacy = bundles.filter(b => [...models.get(b.id).aliases].some(alias =>
        alias === decoded || (decoded && slugify(alias) === decoded)));
    if (legacy.length !== 1) return null;
    const bundle = legacy[0];
    // Retain the original configuration when a legacy title unambiguously
    // identifies it. Never infer a CPU from an unrelated family member.
    const candidates = models.get(bundle.id).units.filter(u => {
        const title = clean(units.get(u.id).raw.common_model);
        const cpu = /\bi[3579]\b/i.exec(title)?.[0];
        return (title === decoded || slugify(title) === decoded) &&
            (!cpu || u.specs.processor.toLowerCase().includes(cpu.toLowerCase()));
    });
    const configs = new Set(candidates.map(u => JSON.stringify(u.specs)));
    if (configs.size !== 1) return bundle;
    const best = candidates.reduce((a, b) => a.price <= b.price ? a : b);
    return { ...bundle, legacyVariant: best.configuration };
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


export async function resolveGuestUnits(refs, tier) {
    const wanted = new Set(refs);
    const { units } = await inventory(tier);
    const found = new Map();
    for (const { unit } of units.values()) {
        if (wanted.has(unit.guestRef)) found.set(unit.guestRef, unit);
    }
    return found;
}
