import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchProducts, suggestions, parseSearch } from '../src/lib/productSearch.js';
import { splitPicks } from '../src/lib/searchPicks.js';

function laptop(id, gpu, price, ramGB = 16) {
    return { id, slug: id, model: 'Latitude ' + id, brand: 'Dell', category: 'Laptop',
        offers: [{ condition: 'B', ram: ramGB + 'GB', ramGB, storage: '512GB SSD',
            drives: [{ type: 'SSD', capacityGB: 512 }], stock: 4, gpu, price }] };
}
const items = [laptop('a', 'Intel Iris Xe', 25000), laptop('b', '', 24000),
    laptop('c', 'NVIDIA GeForce RTX3050', 43000), laptop('d', 'GTX 1650', 32000, 8)];
const run = term => searchProducts(items, term);

test('gaming is an intent even when the model omits the word gaming', () => {
    assert.deepEqual(parseSearch('laptop for gaming').terms, ['laptop']);
    const hits = run('laptop for gaming');
    assert.equal(hits[0].id, 'c');
    assert.deepEqual(splitPicks(hits).picks.map(p => p.id), ['c']);
});
test('unknown or integrated graphics remain alternatives under a tight budget', () => {
    const hits = run('gaming laptop under 30k');
    assert.equal(hits.length, 2);
    assert.deepEqual(splitPicks(hits).picks, []);
    assert.equal(hits.find(p => p.id === 'b').graphicsLabel, 'GPU not listed');
});
test('GPU, budget, quantity and grade are enforced on the same offer', () => {
    assert.deepEqual(run('gaming laptop rtx 3050 under 40k'), []);
    assert.deepEqual(run('gaming laptop RTX 3060'), []);
    assert.deepEqual(run('gaming laptop RTX 3050 5 pcs'), []);
    assert.deepEqual(run('gaming laptop grade A'), []);
    assert.deepEqual(run('gaming laptop RTX-3050 grade B').map(p => p.id), ['c']);
    assert.deepEqual(run('gaming laptop with dedicated graphics under 30k'), []);
});
test('autocomplete and Hinglish use the same gaming ranking', () => {
    const term = 'gaming ke liye laptop';
    assert.deepEqual(suggestions(items, term, new URLSearchParams()), run(term));
    assert.equal(run('games khelne ke liye laptop')[0].id, 'c');
});
test('a gaming monitor search stays in monitors', () => {
    const monitor = { ...items[0], id: 'm', category: 'Monitor', model: 'Dell Display' };
    assert.deepEqual(searchProducts([...items,monitor], 'gaming monitor').map(p => p.id), ['m']);
});
test('a gaming title cannot certify absent GPU information', () => {
    const p = { ...items[1], model: 'Gaming RTX 3050' };
    assert.deepEqual(splitPicks(searchProducts([p], 'gaming laptop')).picks, []);
    assert.deepEqual(searchProducts([p], 'gaming laptop rtx 3050'), []);
});
