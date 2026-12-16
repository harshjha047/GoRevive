import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSearch, searchProducts, suggestions } from '../src/lib/productSearch.js';
import { nearest } from '../src/lib/semantic/match.js';
import { workloadPhrase, suggestionFor, validPhrase } from '../src/lib/semantic/phrase.js';
import { createMatcher } from '../src/lib/server/workloadVectors.js';

const workloads = {
    cad: ['AutoCAD software', 'architecture students', 'drawing house plans'],
    design: ['Photoshop', 'editing photos', 'designing posters', 'digital art'],
    trading: ['stock market', 'trading ke liye', 'tradingview'],
    virtualization: ['running virtual machines', 'docker containers'],
    ml: ['machine learning'], render: ['3D rendering'], analysis: ['data analysis'],
    development: ['Android Studio', 'building websites', 'software engineering'],
    business: ['video calls'], audio: ['music production'], media: ['watching movies'],
    education: ['पढ़ाई के लिए'], video: ['editing footage'], play: ['valorant'],
};
for (const [key, phrases] of Object.entries(workloads)) {
    test('offline workload ' + key, () => {
        for (const phrase of phrases) {
            const q = parseSearch('laptop for ' + phrase);
            assert.equal(q.intent?.semantic, key, phrase);
            assert.deepEqual(q.terms, ['laptop'], phrase);
        }
    });
}

const base = { price: 23000, condition: 'B', ram: '8GB', ramGB: 8, stock: 8,
    storage: '512GB SSD', drives: [{ type: 'SSD', capacityGB: 512 }], gpu: 'Intel HD' };
const strong = { ...base, stock: 2, price: 36000, condition: 'A', ramGB: 16, ram: '16GB', gpu: 'RTX 3050' };
const laptop = { id: 'd', slug: 'd', brand: 'Dell', category: 'Laptop', model: 'Latitude 3420', offers: [base, strong] };
const products = [{ ...laptop, id: 'h', slug: 'h', brand: 'HP', model: 'ProBook', offers: [base] },
    laptop, { ...laptop, category: 'Monitor', id: 'm', slug: 'm' }];
const run = s => searchProducts(products, s);

test('workload ranking and autocomplete use the same offer', () => {
    const term = 'laptop for AutoCAD';
    for (const hits of [run(term), suggestions(products, term, new URLSearchParams())]) {
        assert.deepEqual(hits.map(p => p.id), ['d','h']);
        assert.equal(hits[0].offers[0].price, 36000);
    }
});
test('model, quantity, RAM, GPU, price and grade remain mandatory together', () => {
    for (const suffix of ['3421', '16gb under 30k', '3 pcs grade A', 'grade B RTX 3050',
        'rtx 3060', 'grade A under 30k', 'unlistedbrand', '32gb', '1tb ssd']) {
        assert.deepEqual(run('dell laptop for AutoCAD ' + suffix), [], suffix);
    }
    assert.equal(run('dell 3420 for AutoCAD grade A 2 pcs under 37k')[0].offers[0].stock, 2);
});
test('ambiguous terms and unrelated categories stay literal', () => {
    for (const term of ['Android', 'watch', 'mobile', 'monitor for trading', 'stock', 'machine', 'data', 'laptop for zzz']) {
        assert.ok(!parseSearch(term).intent, term);
    }
    assert.deepEqual(parseSearch('लैपटॉप पढ़ाई के लिए').terms, ['laptop']);
    assert.deepEqual(parseSearch('trading ke liye laptop').terms, ['laptop']);
});
test('only an isolated unknown activity can be sent for a hint', () => {
    for (const phrase of ['user@example.com', 'phone 12345', 'gaming laptop', 'grade a', 'x'.repeat(91), 'editing under budget']) {
        assert.equal(validPhrase(phrase), false);
    }
    for (const query of ['laptop for Latitude', 'laptop for Photoshop', 'composing symphonies', 'laptop for Dell']) {
        assert.equal(workloadPhrase(query, products), null);
    }
});
test('suggested query preserves the prefix and checks current facets', () => {
    const prefix = 'dell laptop under 35k for ';
    const request = workloadPhrase(prefix + 'composing symphonies', products);
    assert.deepEqual(request, { prefix, phrase: 'composing symphonies' });
    const filters = { category: [], price: [], brand: [], grade: [], ram: [] };
    assert.equal(suggestionFor('audio', request, products, filters).value, prefix + 'music production');
    assert.equal(suggestionFor('audio', request, products, { ...filters, grade: ['A'] }), null);
    assert.equal(suggestionFor('unknown', request, products, filters), null);
});
const entries = [['a', [1,0]], ['b', [0,1]]];
test('abstain for zero vectors, weak similarity and close ties', () => {
    for (const v of [[0,0], [-1,-1], [1,1], [1,0.99]]) assert.equal(nearest(v, entries, 0.56, 0.055), null);
});
const profiles = { cad: { name: 'CAD', examples: ['drafting'] }, audio: { name: 'Audio', examples: ['recording'] } };
test('local embedding requests reuse a single reference batch', async () => {
    const calls = [];
    const match = createMatcher(profiles, async (url, options) => {
        assert.equal(url, 'http://127.0.0.1:11434/api/embed');
        const { input } = JSON.parse(options.body);
        calls.push(input);
        return Response.json({ embeddings: input.length === 2 ? [[1,0],[0,1]] : [input[0] === 'tie' ? [1,1] : [0,1]] });
    });
    assert.deepEqual(await Promise.all([match('symphonies'), match('tie')]), ['audio', null]);
    assert.equal(calls.length, 3);
    assert.deepEqual(calls[1], ['symphonies']);
});
test('unavailable or malformed model fails quietly and backs off', async () => {
    for (const result of [null, { embeddings: [[0,0],[1,1]] }, { embeddings: [[1,1]] }]) {
        let calls = 0;
        const match = createMatcher(profiles, async () => {
            calls++;
            if (!result) throw new Error('offline');
            return Response.json(result);
        });
        assert.equal(await match('unknown'), null);
        assert.equal(await match('unknown'), null);
        assert.equal(calls, 1);
    }
});
