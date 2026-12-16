import test from 'node:test';
import assert from 'node:assert/strict';
import { addOffer, summarize, selectOffers } from '../src/lib/inventoryOffers.js';
import { searchCandidates, parseSearch, searchProducts, suggestions, searchUrl } from '../src/lib/productSearch.js';
import { sortProducts } from '../src/lib/priceSlots.js';
import { processorPreference, graphicsClass } from '../src/lib/searchIntent.js';
import { alternatives, splitPicks } from '../src/lib/searchPicks.js';

function bundle(id, brand, model, rows, category = 'Laptop') {
    const groups = new Map();
    for (const [stock, price, condition, ram, storage, processor] of rows) {
        for (let n = 0; n < stock; n++) {
            addOffer(groups, { price, mrp: 45000, condition, specs: { ram, storage, processor } });
        }
    }
    return summarize({ id, slug: id, brand, category, model }, [...groups.values()]);
}

const dell = bundle('dell', 'DELL', 'Latitude 3420', [
    [3, 36500, 'A', '16GB DDR5', '512GB SSD', 'Intel Core i5 11th Gen'],
    [72, 28500, 'B', '8GB', '1TB HDD + 256GB SSD', 'Intel Core i5 11th Gen'],
]);
const hp = bundle('hp', 'HP', 'ProBook 440 G8', [
    [11, 25000, 'A', '16GB', '512GB SSD', 'Intel Core i5 11th Gen'],
]);
const mac = bundle('mac', 'Apple', 'MacBook Air M1', [
    [4, 42000, 'OPEN BOX', '8GB', '256GB SSD', 'M1'],
], 'MacBook');
const data = [dell, hp, mac];
const original = JSON.stringify(data);
const run = term => searchProducts(data, term).map(p => p.id);

for (const [term, ids] of [
    ['16 gb dell i-5 11 gen under ₹37,000', ['dell']],
    ['dell i5 16gb under 35k', []],
    ['latitde 3420', ['dell']],
    ['latiutde', ['dell']],
    ['latitude 3421', []],
    ['latitude 342', []],
    ['dell i7', []],
    ['dell 12th gen', []],
    ['10 pcs grade A dell', []],
    ['10 units grade a 16/512', ['hp']],
    ['grade b 72 pieces 3420', ['dell']],
    ['73 pcs dell', []],
    ['0 pcs', []],
    ['256gb ssd grade b', ['dell']],
    ['1tb ssd', []],
    ['1 tb hdd', ['dell']],
    ['SSD 512GB hp', ['hp']],
    ['dell 16gb ram 256gb ssd', []],
    ['25 hazar ke andar laptop', ['hp']],
    ['laptop 25k se kam', []],
    ['under 25000', []],
    ['up to 25k', ['hp']],
    ['between 26k and 30k', ['dell']],
    ['open box mac book', ['mac']],
    ['laptop m1', ['mac']],
    ['pro book 440', ['hp']],
    ['10 laptops grade a', ['hp']],
    ['16gb ssd laptop', ['hp', 'dell']],
    ['del 3420', ['dell']],
    ['laptops 16gb', ['hp', 'dell']],
    ['   ', ['dell', 'hp', 'mac']],
    ['x'.repeat(181), []],
]) test(term.trim() || 'blank', () => assert.deepEqual(run(term), ids));

test('selected grade reprices the card and sidebar filters cannot reclaim rejected offers', () => {
    const [p] = searchProducts(data, 'grade A dell');
    assert.equal(p.startingPrice, 36500);
    assert.equal(p.totalStock, 3);
    assert.deepEqual(p.availableConditions, ['A']);
    const filters = { search: '', grade: [], price: ['20000-30000'], ram: [], category: [], brand: [] };
    assert.equal(selectOffers(p, filters), null);
    assert.equal(selectOffers(p, filters, 'price').totalStock, 3);
    assert.equal(JSON.stringify(data), original);
});
test('exact model outranks a close typo with more stock', () => {
    const extra = { ...hp, model: 'Latitide 3420', id: 'typo', offers: [{...hp.offers[0], stock: 500}] };
    assert.equal(searchProducts([extra, dell], 'latitude 3420')[0].id, 'dell');
});
test('price sort overrides relevance using eligible offers', () => {
    assert.equal(sortProducts(searchProducts(data, 'laptop grade a'), 'price-desc')[0].id, 'dell');
});
test('prefix suggestions respect the current facets', () => {
    assert.equal(suggestions(data, 'lat 342', new URLSearchParams()).length, 0);
    assert.equal(suggestions(data, 'latitude 342', new URLSearchParams('grade=B'))[0].totalStock, 72);
    assert.equal(suggestions(data, 'lat', new URLSearchParams('brand=HP')).length, 0);
    assert.equal(suggestions(data, 'lap', new URLSearchParams('price=20000-30000&grade=A'))[0].id, 'hp');
});
test('limit the menu and never suggest on empty input', () => {
    const more = Array.from({ length: 15 }, (_, i) => ({ ...hp, id: i }));
    assert.equal(suggestions(more, 'pro', new URLSearchParams()).length, 5);
    assert.deepEqual(suggestions(more, ' ', new URLSearchParams()), []);
});
test('preserve listing filters and avoid forwarding unrelated URL parameters', () => {
    const params = new URLSearchParams('brand=DELL&grade=A&grade=B&search=old');
    assert.equal(searchUrl('/products', params, ' i5 '), '/products?brand=DELL&grade=A&grade=B&search=i5');
    assert.equal(searchUrl('/products', params, ''), '/products?brand=DELL&grade=A&grade=B');
    assert.equal(searchUrl('/', params, 'A&B'), '/products?search=A%26B');
    assert.equal(params.get('search'), 'old');
});
test('parse decimal budgets', () => assert.equal(parseSearch('under 32.5k').max, 32500));

test('a marketing title cannot override a known CPU variant', () => {
    const item = bundle('mix', 'Dell', 'Dell Core i5 11th Gen', [
        [3, 30000, 'A', '16GB', '512GB SSD', 'Intel Core i7 12th Gen'],
    ]);
    assert.deepEqual(searchProducts([item], 'i5'), []);
    assert.deepEqual(searchProducts([item], '11th gen'), []);
    assert.equal(searchProducts([item], 'i7 12th gen').length, 1);
});

test('best laptop for coding ranks strong configurations instead of bulk stock', () => {
    const hits = searchProducts(data, 'best laptop for coding');
    assert.deepEqual(hits.map(p => p.id), ['hp', 'dell', 'mac']);
    assert.equal(hits[1].startingPrice, 36500);
    assert.equal(hits[1].totalStock, 3);
    assert.equal(hits[1].baseSpecs.ram, '16GB DDR5');
    assert.equal(JSON.stringify(data), original);
});
test('budget and quantities take precedence over inferred preferences', () => {
    assert.deepEqual(run('best laptop for coding under 25k'), []);
    assert.deepEqual(run('dell laptop for coding 16gb under 35k'), []);
    const [p] = searchProducts(data, '10 pcs dell for programming under 35k');
    assert.equal(p.totalStock, 72);
    assert.equal(p.startingPrice, 28500);
    assert.deepEqual(run('10 pcs grade a dell for coding'), []);
});
test('autocomplete lists the same recommendations and respects grade selection', () => {
    const term = 'best laptop for coding';
    assert.deepEqual(suggestions(data, term, new URLSearchParams()), searchProducts(data, term));
    const [p] = suggestions(data, term, new URLSearchParams('grade=B'));
    assert.equal(p.startingPrice, 28500);
    assert.equal(p.totalStock, 72);
});
test('Hinglish, explicit category and use case aliases', () => {
    assert.deepEqual(run('mujhe coding ke liye laptop chahiye 30k ke andar'), ['hp', 'dell']);
    assert.deepEqual(run('best laptop for web development'), run('best laptop for coding'));
    assert.deepEqual(run('best laptop for students under 26k'), ['hp']);
    assert.deepEqual(run('laptop for excel grade b'), ['dell']);
    assert.deepEqual(run('best laptop for coding 3421'), []);
});
test('non-computers stay out of workload suggestions', () => {
    const other = { ...hp, category: 'Monitor', model: 'HP Monitor' };
    assert.deepEqual(searchProducts([other], 'programming'), []);
});
test('video editing favours a known discrete GPU', () => {
    const graphics = { ...hp, id: 'gpu', offers: [{...hp.offers[0], gpu: 'GeForce RTX 3050', price: 41000}] };
    assert.equal(searchProducts([hp, graphics], 'video editing laptop')[0].id, 'gpu');
});


const facets = { category: [], grade: [], brand: [], price: [], ram: [] };
test('workload text does not consume grade A', () => {
    assert.equal(parseSearch('best laptop for coding grade A').grade, 'A');
    assert.deepEqual(run('best laptop for coding grade A under 25k'), []);
    assert.deepEqual(run('a laptop for coding grade A under 30k'), ['hp']);
});
test('generation and CPU tier contribute only when known', () => {
    const pref = (processor, cpuGeneration) => processorPreference({ processor, cpuGeneration });
    assert.equal(pref('Unknown', 13), 0);
    assert.ok(pref('Intel Core i5', 12) > pref('Intel Core i5', 8));
    assert.ok(pref('Ryzen 7') > pref('Ryzen 3'));
    assert.ok(pref('Apple M2 Pro') > pref('M1'));
});
test('unknown graphics do not imply a dedicated GPU', () => {
    assert.equal(graphicsClass('Intel Iris Xe'), 'integrated');
    assert.equal(graphicsClass('NVIDIA RTX 3050'), 'dedicated');
    assert.equal(graphicsClass('N/A'), 'unknown');
    assert.equal(splitPicks(searchProducts(data, 'video editing')).picks.length, 0);
});
test('same model is shown once when several badges overlap', () => {
    const hits = searchProducts(data, 'best laptop for coding');
    const { picks, rest } = splitPicks(hits);
    assert.equal(picks[0].id, 'hp');
    assert.ok(picks[0].badges.includes('Budget Pick'));
    assert.equal(picks[0].totalStock, 11);
    assert.equal(new Set([...picks, ...rest].map(p => p.id)).size, hits.length);
    assert.equal(picks.length + rest.length, hits.length);
    assert.deepEqual(splitPicks(data).picks, []);
});
test('three distinct winners and no duplicates when price and fit differ', () => {
    const rows = [bundle('fast','HP','Fast',[[2,45000,'A','16GB','512GB SSD','Intel Core i7 12th Gen']]),
        bundle('value','HP','Value',[[2,27000,'B','16GB','512GB SSD','Intel Core i5 11th Gen']]),
        bundle('low','HP','Low',[[2,25000,'B','16GB','256GB SSD','Unknown']])];
    const { picks, rest } = splitPicks(searchProducts(rows, 'coding'));
    assert.deepEqual(picks.map(p => p.badges[0]), ['Best Match','Best Value','Budget Pick']);
    assert.equal(rest.length, 0);
});
test('no badge for a cheaper fallback below preferred memory', () => {
    const hits = searchProducts(data, 'dell laptop for coding under 35k');
    assert.equal(hits[0].startingPrice, 28500);
    assert.equal(splitPicks(hits).picks.length, 0);
});
test('suggested budget change preserves brand, grade and stock', () => {
    const search = 'dell grade A 3 pcs for coding under ₹30,000';
    const originalFilters = { ...facets, search };
    const [edit] = alternatives(data, originalFilters, []);
    assert.equal(edit.key, 'search');
    assert.equal(edit.count, 1);
    assert.deepEqual(run(edit.value), ['dell']);
    assert.equal(parseSearch(edit.value).max, 36500);
    assert.equal(originalFilters.search, search);
    assert.deepEqual(alternatives(data, { ...facets, search: search.replace('3 pcs','4 pcs') }, []), []);
});
test('an alternate facet must be sufficient on its own', () => {
    const filters = { ...facets, search: 'grade B laptop', brand: ['HP'], ram: ['8GB'] };
    const candidates = searchCandidates(data, filters.search);
    const changes = alternatives(data, filters, candidates);
    assert.deepEqual(changes.map(c => c.key), ['brand']);
    assert.equal(changes[0].count, 1);
});
test('stock, price and reasons come from the chosen offer only', () => {
    const [p] = searchProducts(data, 'dell coding');
    assert.equal(p.offers.length, 1);
    assert.equal(p.startingPrice, 36500);
    assert.equal(p.totalStock, 3);
    assert.ok(p.fit.reasons.includes('16GB RAM'));
    assert.equal(JSON.stringify(data), original);
});

test('comparable grade B beats grade D for coding even with an i7 title', () => {
    const d = bundle('7400', 'Dell', 'DELL Latitude 7400 2 in 1 | Touch Intel Core i7 8t',
        [[1, 24600, 'D', '16GB', 'SSD', 'Intel']]);
    const b = bundle('T490', 'Lenovo', 'Lenovo THINKPAD T490 Intel Core i5 8th Gen 16GB 25',
        [[1, 24000, 'B', '16GB', 'SSD', '']]);
    const hits = searchProducts([d, b], 'best laptop for coding');
    assert.deepEqual(hits.map(p => p.id), ['T490', '7400']);
    assert.ok(hits[0].fit.reasons.includes('Intel Core i5 Gen 8'));
    assert.ok(hits[1].fit.reasons.includes('Intel Core i7'));
    assert.deepEqual(splitPicks(hits).rest.map(p => p.id), ['7400']);
    assert.deepEqual(searchProducts([d, b], 'grade D laptop for coding').map(p => p.id), ['7400']);
});

test('grade preference preserves the selected offer price and quantity', () => {
    const item = bundle('mix', 'HP', 'ProBook', [
        [5, 22200, 'D', '16GB', '512GB SSD', 'Core i5'],
        [2, 23000, 'B', '16GB', '512GB SSD', 'Core i5'],
    ]);
    const [p] = searchProducts([item], 'coding');
    assert.equal(p.startingPrice, 23000);
    assert.equal(p.totalStock, 2);
    assert.ok(p.fit.reasons.includes('512GB SSD'));
    const [limited] = searchProducts([item], 'coding under 22500');
    assert.equal(limited.startingPrice, 22200);
    assert.equal(limited.totalStock, 5);
});

test('title fallback does not replace a specific variant processor', () => {
    const item = bundle('x', 'Dell', 'Latitude Intel Core i7 12th Gen',
        [[1, 29000, 'B', '16GB', '256GB SSD', 'Core i5']]);
    const [p] = searchProducts([item], 'coding');
    assert.ok(p.fit.reasons.includes('Core i5'));
    assert.ok(!p.fit.reasons.join(' ').includes('i7'));
});

test('generic laptop searches do not favour the word Notebook in product titles', () => {
    const notebook = bundle('one', 'HP', 'HP Notebook 15s', [[1, 39399, 'OPEN BOX', '8GB', '512GB SSD', 'Ryzen 3']]);
    const more = bundle('many', 'HP', 'HP EliteBook 840', [[12, 33500, 'B', '16GB', '512GB SSD', 'Core i5']]);
    for (const query of ['laptop', 'notebook', 'HP laptop']) {
        assert.deepEqual(searchProducts([notebook, more], query).map(p => p.id), ['many', 'one']);
    }
    assert.deepEqual(searchProducts([notebook, more], 'HP notebook 15s').map(p => p.id), ['one']);
});
