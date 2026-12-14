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
    ['@/lib/site', 'export const imageUrl = value => value || null'],
]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (stubs.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(stubs.get(name)), shortCircuit: true };
        if (name === '@/lib/slug') return next(new URL('../src/lib/slug.js', import.meta.url).href, context);
        return next(name, context);
    },
});
const { getProductBundles, getUnitsByIds, getUnitsForModel, toUnit, findBundle } =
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
