// Run with Node >= 22.15: node --test tests/inventory.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { selectOffers } from '../src/lib/inventoryOffers.js';

// Exercise the production adapter with an isolated PHP feed and no network.
const stubs = new Map([
    ['server-only', 'export {}'],
    ['./php', 'export const phpPost = async () => ({ data: globalThis.inventoryFixture }), isTrue = () => true'],
    ['./cache', 'export const cached = (key, ttl, loader) => loader()'],
    ['@/lib/site', 'export const imageUrl = value => value || null; export const photoUrl = value => value || null'],
]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (stubs.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(stubs.get(name)), shortCircuit: true };
        if (name === '@/lib/slug') return next(new URL('../src/lib/slug.js', import.meta.url).href, context);
        return next(name, context);
    },
});
const { getProductBundles, getUnitsByIds, getUnitsForModel, toUnit, findBundle, resolveGuestUnits } =
    await import('../src/lib/server/inventory.js');
hooks.deregister();

const row = (imei1, changes = {}) => ({
    imei1, model: 'Latitude 3420 Core i5', brand: 'Dell', product_category: 'Laptop',
    memory_ram: ' 16 gb ddr 5 ', internal_storage: '512 GB SSD/N/A', Stock_Type: 'grade a',
    Cust_Price: '36500.00', Ret_Price: 31000, MRP: 51000, purchase_price: 19999,
    ...changes,
});
const load = rows => {
    globalThis.inventoryFixture = rows;
    return getProductBundles();
};
const filters = { price: [], ram: [], grade: [], category: [], brand: [], search: '' };
const mixed = () => [
    row('x1'), row('x2'), row('x3'),
    ...Array.from({ length: 72 }, (_, i) => row('serial-' + i, {
        Stock_Qty: 72, Stock_Type: 'B', memory_ram: '8gb', Cust_Price: 28500, MRP: 40000,
    })),
];

test('one purchasable unit per unique serial, including repeated lot quantities', async () => {
    const [p] = await load([...mixed(), row('x1'), row(''), row('   ')]);
    assert.equal(p.totalStock, 75);
    assert.equal(p.offers.length, 2);
    assert.equal(p.mrp, 40000);
    assert.equal(p.baseSpecs.ram, '8GB');
    assert.equal((await getUnitsForModel(p.id)).length, 75);
    assert.equal((await getUnitsByIds(['x1', 'x1', 'absent'])).size, 1);
});

test('grade, price and RAM must match on the same offer', async () => {
    const [p] = await load(mixed());
    const f = { ...filters, grade: ['A'], price: ['20000-30000'] };
    assert.equal(selectOffers(p, f), null);
    assert.equal(selectOffers(p, { ...f, price: [], ram: ['8GB'] }), null);
    const a = selectOffers(p, f, 'price');
    assert.equal(a.startingPrice, 36500);
    assert.equal(a.totalStock, 3);
    assert.equal(a.mrp, 51000);
    assert.deepEqual(a.baseSpecs, { ram: '16GB DDR5', storage: '512GB SSD' });
    assert.deepEqual(selectOffers(p, f, 'grade').availableConditions, ['B']);
    assert.equal(p.totalStock, 75);
});

test('exclude zero, invalid quantities and invalid prices across all readers', async () => {
    const bad = [0, '0', -1, 1.5, ' ', 'unknown', true];
    const rows = bad.map((Stock_Qty, i) => row('q'+i, { Stock_Qty }))
        .concat([null, -1, 0, 'Infinity', 'NaN', true].map((Cust_Price, i) => row('p'+i, { Cust_Price })));
    assert.deepEqual(await load(rows), []);
    assert.deepEqual(await getUnitsForModel(rows[0].model), []);
    assert.equal((await getUnitsByIds(rows.map(r => r.imei1))).size, 0);
});

test('quarantine conflicting duplicates in either order, including a third copy', async () => {
    const a = row('x'), b = row('x', { Stock_Qty: 0 });
    for (const rows of [[a,b,a], [b,a], [a,row('x',{Cust_Price:1})]]) {
        assert.deepEqual(await load(rows), []);
        assert.equal((await getUnitsByIds(['x'])).size, 0);
    }
});

test('independent tier prices, missing prices, no raw fields in listings', async () => {
    const [p] = await load([row('secret-1'), row('secret-2', { Ret_Price: 0 })]);
    const [r] = await getProductBundles('retailer');
    assert.equal(r.startingPrice, 31000);
    assert.equal(r.totalStock, 1);
    assert.equal(p.totalStock, 2);
    assert.doesNotMatch(JSON.stringify(p), /secret-|19999|31000|purchase_price|imei/);
    assert.equal((await getUnitsByIds(['secret-2'], 'retailer')).size, 0);
    assert.equal((await getProductBundles('unknown'))[0].startingPrice, 36500);
});

test('exact model wins over a common name and slugs remain consistent across tiers', async () => {
    const [a,b] = await load([row('x',{model:'Other',common_model:'Same',Ret_Price:0}),row('y',{model:'Same'})]);
    assert.notEqual(a.slug, b.slug);
    assert.equal((await findBundle(b.slug,'retailer')).id,'Same');
    assert.deepEqual((await getUnitsForModel('Same')).map(u=>u.id),['y']);
});

test('fallback serial, normalized grade and multi-drive storage', () => {
    const u = toUnit(row(' ',{imei:' 001 ', Stock_Type:'open-box', internal_storage:'1 TB HDD / 256 gb SSD / -'}));
    assert.equal(u.id,'001');
    assert.equal(u.condition,'OPEN BOX');
    assert.equal(u.specs.storage,'1TB HDD + 256GB SSD');
    assert.match(u.specs.processor,/Core i5/);
});

test('fresh empty inventory replaces earlier snapshot', async () => {
    await load(mixed());
    assert.deepEqual(await load([]), []);
    assert.equal((await getUnitsByIds(['x1'])).size,0);
});

test('structured capacities and explicit CPU generation, no guesses for missing specs', async () => {
    const [p] = await load([row('x', { processor: 'Intel Core i5 11th Gen', internal_storage: '1 TB HDD / 256 gb SSD' })]);
    const [o] = p.offers;
    assert.equal(o.ramGB, 16);
    assert.equal(o.cpuFamily, 'i5');
    assert.equal(o.cpuGeneration, 11);
    assert.deepEqual(o.drives, [{capacityGB:1000,type:'HDD'}, {capacityGB:256,type:'SSD'}]);
    const [unknown] = await load([row('y', {memory_ram:'N/A', internal_storage:'-', processor:''})]);
    assert.equal(unknown.offers[0].ramGB, null);
    assert.equal(unknown.offers[0].cpuGeneration, null);
    assert.deepEqual(unknown.offers[0].drives, []);
});

test('placeholder serials cannot create sellable stock', async () => {
    assert.deepEqual(await load(['N/A', '0', '-', 'null', {}, true].map(id => row(id))), []);
});

import { configurationFor, matchesSnapshot } from '../src/lib/productConfiguration.js';
import { searchProducts, suggestions } from '../src/lib/productSearch.js';
import { productPath, slugify } from '../src/lib/slug.js';

const latitude = row('seven', {
    model: 'DELL LATITUDE 3420', model_code: 'GRLADELA0681',
    model_name: 'DELL-LATITUDE 3420-Intel Core i7-11th Gen-16GB-14 Inches',
    common_model: 'DELL LATITUDE 3420 Intel Core i7 11th Gen 16GB 512',
    cpu_core: 'Intel Core i7', cpu_gen: '11th Gen', memory_ram: '16GB',
    internal_storage: '/512GB SSD', display_size: '14 Inches', Stock_Type: 'B',
    Ret_Price: 37000, Cust_Price: 39000, MRP: 0,
});
const five = { ...latitude, imei1: 'five', model_code: 'SKU5', cpu_core: 'Intel Core i5',
    model_name: latitude.model_name.replace('i7','i5'), common_model: latitude.common_model.replace('i7','i5'),
    Ret_Price: 33500, Cust_Price: 35000 };

test('Latitude 3420 stays one family and each CPU resolves its own serial in either feed order', async () => {
    for (const rows of [[five, latitude], [latitude, five]]) {
        const customer = await load(rows);
        assert.equal(customer.length, 1);
        assert.equal(searchProducts(customer, '3420 i7')[0].startingPrice, 39000);
        const items = await getProductBundles('retailer');
        const [p] = items;
        assert.equal(p.model, latitude.model);
        assert.equal(p.slug, 'dell-latitude-3420');
        assert.equal(p.totalStock, 2);
        assert.equal(p.startingPrice, 33500);
        assert.equal((await findBundle(slugify(five.common_model))).id, p.id);
        assert.equal((await findBundle(slugify(latitude.common_model))).id, p.id);
        const units = await getUnitsForModel(p.id, 'retailer');
        const oldLink = await findBundle(slugify(latitude.common_model), 'retailer');
        assert.equal(configurationFor(units, oldLink.legacyVariant).selected.id, 'seven');
        for (const result of [searchProducts(items, '3420 i7 11th gen')[0],
            suggestions(items, '3420 i7', new URLSearchParams())[0]]) {
            assert.equal(result.totalStock, 1);
            assert.equal(result.startingPrice, 37000);
            assert.equal(result.offers[0].cpuFamily, 'i7');
            assert.equal(result.offers[0].cpuGeneration, 11);
            assert.equal(result.model_code, latitude.model_code);
            const variant = new URL(productPath(result), 'https://example.org').searchParams.get('variant');
            assert.ok(variant);
            const state = configurationFor(units, variant);
            assert.equal(state.selected.specs.processor, 'Intel Core i7 Gen 11');
            assert.deepEqual(state.matching.map(u => u.id), ['seven']);
            assert.deepEqual(state.grades.get('B'), {stock:1, price:37000, variant});
            assert.equal(configurationFor(units, variant, new Set(['seven'])).matching.length, 0);
        }
        assert.equal(searchProducts(items,'3420 i5')[0].totalStock, 1);
        for (const query of ['i7 under 35k','2 pcs i7','3420 i7 10th gen','SKU5 i7','i5 GRLADELA0681']) {
            assert.deepEqual(searchProducts(items, query), [], query);
        }
    }
});

test('structured CPU wins over stale marketing titles and unknowns never match an explicit CPU', async () => {
    const unknown = { ...latitude, imei1:'missing', cpu_core:'', cpu_gen:'', model_name:'', common_model:'' };
    const items = await load([unknown, { ...latitude, common_model:five.common_model, model_name:five.model_name }]);
    assert.equal(searchProducts(items,'i7 11th gen')[0].totalStock, 1);
    assert.equal(searchProducts(items,'11th gen')[0].totalStock, 1);
    assert.deepEqual(searchProducts(items,'i5'), []);
    assert.equal(toUnit({ ...latitude, cpu_core:'', cpu_gen:'' }).specs.processor, 'Intel Core i7 11th Gen');
    assert.equal(toUnit({ ...unknown, common_model:five.common_model, model_name:latitude.model_name }).specs.processor, '');
    const units = await getUnitsForModel(latitude.model);
    const state = configurationFor(units, searchProducts(items,'i7')[0].configuration);
    assert.deepEqual(state.matching.map(u=>u.id), ['seven']);
    assert.ok(state.options[0].choices.some(([label]) => label === ''));
});

test('case and whitespace normalize within a brand and category only', async () => {
    const rows = [five, { ...latitude, model:'  dell  latitude 3420 ' },
        { ...five, imei1:'screen', product_category:'Monitor' }, { ...five, imei1:'other', brand:'Other' }];
    const items = await load(rows);
    assert.equal(items.length, 3);
    assert.equal(new Set(items.map(p => p.slug)).size, 3);
    const p = items.find(x => x.totalStock === 2);
    assert.equal((await getUnitsForModel(p.id)).length, 2);
    assert.equal((await load([...rows].reverse())).find(x=>x.totalStock === 2).slug, p.slug);
});

test('selection respects CPU, dependent RAM, grade, price and serial eligibility', async () => {
    await load([{ ...five, memory_ram:'8GB', Stock_Type:'A' }, latitude,
        { ...latitude, imei1:'expensive', Cust_Price:41000 }, { ...latitude, imei1:'more', memory_ram:'32GB' }]);
    const units = await getUnitsForModel(latitude.model);
    const first = configurationFor(units);
    assert.equal(first.selected.id, 'five');
    const next = configurationFor(units, first.options[0].choices.find(([v]) => v.includes('i7'))[1]);
    assert.deepEqual(next.options.find(o => o.key === 'ram').choices.map(([v])=>v), ['16GB','32GB']);
    assert.equal(next.grades.has('A'), false);
    assert.equal(next.grades.get('B').stock, 2);
    assert.equal(next.matching.length, 1);
    assert.equal(configurationFor(units, next.prices[1][1]).matching[0].id, 'expensive');
    assert.equal(configurationFor(units, 'expired').unavailable, true);
    assert.equal(configurationFor([]).matching.length, 0);
});

test('cart snapshot rejects changed price, configuration or serial before allocation', async () => {
    await load([five, latitude]);
    const found = await getUnitsByIds(['seven']);
    const { configuration, price } = found.get('seven').unit;
    const snapshot = {id:'seven', configuration, price};
    assert.ok(matchesSnapshot(['seven'], found, [snapshot]));
    for (const change of [{id:'five'}, {configuration:'stale'}, {price:1}]) {
        assert.equal(matchesSnapshot(['seven'], found, [{...snapshot, ...change}]), false);
    }
    assert.equal(matchesSnapshot(['seven'], found, []), false);
    assert.ok(matchesSnapshot(['seven'], found, undefined));
});

test('cart route rejects stale mixed batches before PHP and allocates the exact accepted serial', async () => {
    await load([five, latitude]);
    const units = await getUnitsForModel(latitude.model, 'retailer');
    const expected = units.map(({id, configuration, price}) => ({id, configuration, price}));
    const mocks = new Map([
        ['next/server', 'export const NextResponse = Response'],
        ['@/lib/server/php', 'export const isTrue = () => true, phpPost = async (_, body) => globalThis.sent.push(body.cartJSON[0])'],
        ['@/lib/server/session', 'export const getSessionUser = async () => ({crm_party_code:"test"}), unauthorized = () => {}, isRetailer = () => true'],
        ['@/lib/server/orders', 'export const getServerCart = async () => []'],
        ['@/lib/server/searchAnalytics', 'export const scheduleConversion = async () => {}'],
    ]);
    const handle = registerHooks({
        resolve(name, context, next) {
            if (mocks.has(name)) return {url:'data:text/javascript,' + encodeURIComponent(mocks.get(name)), shortCircuit:true};
            if (name.startsWith('@/lib/')) return next(new URL('../src/' + name.slice(2) + '.js', import.meta.url).href, context);
            return next(name, context);
        },
    });
    globalThis.sent = [];
    try {
        const { POST } = await import('../src/app/api/cart/route.js');
        const post = lines => POST({ json: async () => ({ids:lines.map(l => l.id), action:'P', expected:lines}) });
        assert.equal((await post([expected[0], {...expected[1], price:33500}])).status, 409);
        assert.equal((await post([{...expected[1], configuration:expected[0].configuration}])).status, 409);
        assert.deepEqual(globalThis.sent, []);
        assert.equal((await post([expected[1]])).status, 200);
        assert.equal(globalThis.sent.length, 1);
        assert.equal(globalThis.sent[0].productid, 'seven');
        assert.equal(globalThis.sent[0].price, 37000);
        assert.equal(globalThis.sent[0].model_code, latitude.model_code);
    } finally {
        handle.deregister();
        delete globalThis.sent;
    }
});

test('guest reference follows one unit across buyer prices and expires after a spec change', async () => {
    await load([row('x1'), row('x2')]);
    const units = await getUnitsByIds(['x1','x2'], 'customer');
    const { guestRef, price } = units.get('x1').unit;
    assert.match(guestRef,/^[a-f0-9]{24}$/);
    assert.notEqual(guestRef,units.get('x2').unit.guestRef);
    assert.equal(price,36500);
    const retailer = (await resolveGuestUnits([guestRef],'retailer')).get(guestRef);
    assert.equal(retailer.id,'x1');
    assert.equal(retailer.price,31000);
    await load([row('x1',{memory_ram:'8GB'})]);
    assert.equal((await resolveGuestUnits([guestRef],'customer')).size,0);
});
