import { preference, updatePreference, siteState, saveChoice } from '../src/lib/searchConsent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { topics, validateEvent } from '../src/lib/searchMetrics.js';
import { makeEvent, attribute } from '../src/lib/server/searchAttribution.js';
import { buildReport, html } from '../scripts/search-report-lib.mjs';

const id = '12345678-1234-4000-8000-123456789012';
const secret = 'x'.repeat(32);
const now = new Date('2026-01-02T12:00:00Z');
const view = { view: id, kind: 'results', count: 2, tags: ['laptop', 'coding'] };
const click = { ...view, kind: 'click', source: 'pick', position: 1, slug: 'latitude-7400' };
const model = { slug: click.slug, model_code: 'MODEL_X' };
const event = (session = id) => makeEvent(validateEvent(click), session, secret, model, now);

test('extract only vocabulary tags and discard free text and personal details', () => {
    const t = topics('best Dell 16 GB laptop for coding under 35k 9876543210 alice@example.com');
    assert.deepEqual(t, ['16gb', 'coding', 'dell', 'laptop', 'under-40k']);
    assert.deepEqual(topics('alice@example.com 9876543210'), ['other']);
    assert.ok(topics('10 pcs dell grade A for coding').includes('grade-a'));
});
test('browser cannot assert a sale, custom query or model code', () => {
    for (const kind of ['cart','purchase','paid','checkout']) assert.equal(validateEvent({ ...view, kind }), null);
    assert.equal(validateEvent({ ...view, tags: ['arbitrary text'] }), null);
    assert.deepEqual(validateEvent({ ...view, purchased: true, model_code: 'x', raw: 'alice' }),
        { view: id, kind: 'results', topic: 'coding laptop', count: 2 });
});
test('bound counts, ids, slugs and click positions', () => {
    for (const edit of [{ view: 'bad' }, { count: -1 }, { count: 0 }, { count: 1234567 }, { position: 3 },
        { source: 'unknown' }, { slug: '../orders' }, { tags: [] }]) {
        assert.equal(validateEvent({ ...click, ...edit }), null);
    }
});
test('only zero-result pages can send an accepted alternative', () => {
    const alt = { ...view, kind: 'alternative', change: 'price' };
    assert.equal(validateEvent(alt), null);
    assert.equal(validateEvent({ ...alt, count: 0 }).change, 'price');
});
test('click ids deduplicate retries and do not store account, session or model codes', () => {
    assert.equal(event()._id, event()._id);
    assert.notEqual(event()._id, event('another')._id);
    assert.equal(event().view, makeEvent(validateEvent(view), id, secret, null, now).view);
    assert.ok(!JSON.stringify(event()).includes(id));
    assert.ok(!JSON.stringify(event()).includes(model.model_code));
    assert.equal(makeEvent(click, id, secret, {slug:'wrong'}), null);
});

function mockCollection(rows) {
    return { async findOneAndUpdate(query, update, { sort }) {
        const matched = rows.filter(row => Object.entries(query).every(([key, condition]) =>
            typeof condition === 'object' ? row[key] >= condition.$gte && row[key] <= condition.$lte : condition === row[key]));
        const field = Object.keys(sort)[0];
        const first = matched.sort((a,b) => b[field] - a[field])[0];
        if (first) Object.assign(first, update.$set);
    } };
}
const run = (rows, action, minutes, account = 'buyer1', session = id, code = model.model_code) =>
    attribute(mockCollection(rows), action, [code, code], session, account, secret, new Date(+now + minutes * 60000));

test('only the latest matching click gets credit, repeated confirmation is idempotent', async () => {
    const rows = [event(), { ...event(), createdAt: new Date(+now + 5000) }];
    await run(rows, 'cart', 1);
    await run(rows, 'purchase', 5);
    await run(rows, 'purchase', 6);
    assert.deepEqual(rows.map(r => Boolean(r.purchased)), [false, true]);
    assert.ok(!JSON.stringify(rows).includes('buyer1'));
});
test('no purchase credit without a confirmed cart add on the same account', async () => {
    const rows = [event()];
    await run(rows, 'purchase', 1);
    assert.ok(!rows[0].purchased);
    await run(rows, 'cart', 1);
    await run(rows, 'purchase', 2, 'buyer2');
    assert.ok(!rows[0].purchased);
});
test('no attribution across mismatched models, sessions or expired windows', async () => {
    const rows = [event()];
    await run(rows, 'cart', 1, 'buyer1', 'other');
    await run(rows, 'cart', 2, 'buyer1', id, 'different');
    await run(rows, 'cart', 31);
    assert.ok(!rows[0].cartAt);
    await run(rows, 'cart', 1);
    await run(rows, 'purchase', 32);
    assert.ok(!rows[0].purchased);
});
test('report separates results, zero results, alternatives and orphan clicks', () => {
    const report = buildReport([
        { result: 1, count: 0, topic:'hp', alternative:1 },
        { result: 1, count: 3, topic:'hp', click:1, cart:1, paid:1 },
        { result: 0, click:1, topic:'other' },
    ], { sources: [], products: [{ product:'<example>' }] });
    assert.equal(report.total.views, 2);
    assert.equal(report.total.alternatives, 1);
    assert.equal(report.total['purchase rate'], '50.0%');
    assert.equal(report.missing[0].zero, 1);
    assert.match(html(report, 7, now), /&lt;example&gt;/);
    assert.equal(buildReport([], {}).total['click rate'], '—');
});

// Exercise the real endpoint with isolated service boundaries.
const mocks = new Map([
    ['@/lib/server/rateLimit', 'export const clientIp=async()=>"local",rateLimit=()=>({ok:globalThis.allowed})'],
    ['@/lib/server/session', 'export const getPriceTier=async()=>"customer"'],
    ['@/lib/server/inventory', 'export const getProductBundles=async()=>globalThis.catalogue'],
    ['@/lib/server/searchAnalytics', 'export const analyticsSession=async()=>globalThis.session, searchCollection=async()=>globalThis.metricsDB'],
]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (mocks.has(name)) return {url:'data:text/javascript,'+encodeURIComponent(mocks.get(name)),shortCircuit:true};
        if (name.startsWith('@/lib/')) return next(new URL('../src/'+name.slice(2)+'.js', import.meta.url).href,context);
        return next(name,context);
    },
});
const { POST } = await import('../src/app/api/search-events/route.js');
hooks.deregister();
const origin = 'https://example.test';
function post(data, custom = {}) {
    const body = JSON.stringify(data);
    return POST(new Request(origin+'/api/search-events', {method:'POST', body,
        headers:{origin,'content-type':'application/json','content-length':String(body.length),...custom}}));
}
test('endpoint enforces opt-in, origin, limits, validation and catalogue membership', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = origin;
    process.env.SEARCH_ANALYTICS_SECRET = secret;
    globalThis.catalogue = [model];
    globalThis.allowed = true;
    const writes = [];
    globalThis.metricsDB = { updateOne: async (_, change) => writes.push(change.$setOnInsert) };
    globalThis.session = null;
    assert.equal((await post(view)).status, 204);
    assert.equal(writes.length, 0);
    globalThis.session = id;
    assert.equal((await post(click, {origin:'https://other.test'})).status, 403);
    assert.equal((await post(view, {'content-length':'3000'})).status, 413);
    assert.equal((await post(view, {'content-type':'text/plain'})).status, 415);
    globalThis.allowed = false;
    assert.equal((await post(view)).status, 429);
    globalThis.allowed = true;
    assert.equal((await post({...click, slug:'unknown'})).status, 400);
    assert.equal((await post({...view, kind:'purchase'})).status, 400);
    assert.equal(writes.length, 0);
    assert.equal((await post(click)).status, 204);
    assert.equal(writes.length, 1);
    assert.equal(writes[0]._id, event()._id);
    globalThis.metricsDB = { updateOne: async () => { throw Error('offline'); } };
    assert.equal((await post(view)).status, 503);
});

test('privacy switches prevent recording and database failures stay outside commerce', async () => {
    const services = new Map([
        ['server-only', 'export {}'],
        ['next/headers', 'export const cookies=async()=>({get:key=>({value:key==="gr_choice_v1"?globalThis.choice:globalThis.session})}),headers=async()=>new Headers(globalThis.privacy)'],
        ['next/server', 'export const after=fn=>globalThis.tasks.push(fn)'],
        ['./mongo', 'export const isMongoConfigured=()=>true,getDb=async()=>{throw Error("offline")}'],
    ]);
    const isolated = registerHooks({
        resolve(name, context, next) {
            if (services.has(name)) return {url:'data:text/javascript,'+encodeURIComponent(services.get(name)),shortCircuit:true};
            if (['../searchMetrics','./searchAttribution'].includes(name)) return next(name+'.js', context);
            return next(name,context);
        },
    });
    const server = await import('../src/lib/server/searchAnalytics.js');
    isolated.deregister();
    globalThis.session = id;
    globalThis.tasks = [];
    globalThis.privacy = {};
    process.env.SEARCH_ANALYTICS_SECRET = secret;
    process.env.NEXT_PUBLIC_SEARCH_ANALYTICS = 'true';
    process.env.SEARCH_ANALYTICS_ENABLED = 'false';
    await server.scheduleConversion('purchase', ['model'], 'customer');
    assert.equal(globalThis.tasks.length, 0);
    process.env.SEARCH_ANALYTICS_ENABLED = 'true';
    for (const privacy of [{'sec-gpc':'1'}, { dnt:'1' }]) {
        globalThis.privacy = privacy;
        assert.equal(await server.analyticsSession(), null);
    }
    globalThis.privacy = {};
    globalThis.choice = 'essential';
    assert.equal(await server.analyticsSession(), null);
    globalThis.choice = 'all';
    await server.scheduleConversion('cart', ['model'], 'customer');
    assert.equal(globalThis.tasks.length, 1);
    await assert.doesNotReject(globalThis.tasks[0]);
});

function browserFixture() {
    let cookie = '';
    const browser = {
        navigator: { cookieEnabled: true },
        location: { protocol: 'https:' },
        crypto: { getRandomValues: bytes => globalThis.crypto.getRandomValues(bytes) },
        document: {
            get cookie() { return 'theme=light;' + cookie; },
            set cookie(value) {
                browser.lastWrite = value;
                cookie = value.includes('Max-Age=0;') ? '' : value.split(';')[0];
            },
        },
    };
    return browser;
}

test('browser without randomUUID can opt in and out with secure random bytes', () => {
    const b = browserFixture();
    assert.equal(preference(b), 'off');
    assert.equal(updatePreference(b, true), 'on');
    assert.match(b.lastWrite, /Max-Age=86400; Secure/);
    assert.equal(updatePreference(b, false), 'off');
    assert.equal(preference(b), 'off');
});
test('GPC and DNT prevent the cookie write itself', () => {
    const b = browserFixture();
    b.navigator.globalPrivacyControl = true;
    assert.equal(updatePreference(b, true), 'gpc');
    b.navigator.globalPrivacyControl = false;
    b.navigator.doNotTrack = '1';
    assert.equal(updatePreference(b, true), 'dnt');
    assert.equal(b.lastWrite, undefined);
});
test('missing randomness and rejected writes are distinct and leave tracking off', () => {
    const b = browserFixture();
    b.crypto = {};
    assert.equal(updatePreference(b, true), 'random');
    b.crypto = { randomUUID: () => id };
    b.document = { get cookie() { return ''; }, set cookie(value) { void value; } };
    assert.equal(updatePreference(b, true), 'write');
    assert.equal(preference(b), 'off');
});
test('inaccessible cookies fail closed and blocked removal is reported', () => {
    const b = browserFixture();
    b.document = { get cookie() { throw Error('blocked'); } };
    assert.equal(updatePreference(b, true), 'cookies');
    b.document = { get cookie() { return 'gr_search_v1=' + id; } };
    assert.equal(updatePreference(b, false), 'remove');
});

function cookieJar() {
    const b = browserFixture();
    const jar = new Map();
    const writes = [];
    b.document = {
        get cookie() { return [...jar].map(([k,v]) => k + '=' + v).join('; '); },
        set cookie(value) {
            writes.push(value);
            const [key, data] = value.split(';')[0].split('=');
            if (value.includes('Max-Age=0;')) jar.delete(key);
            else jar.set(key, data);
        },
    };
    return { b, jar, writes };
}

test('one choice enables analytics and withdrawal clears the identifier', () => {
    const { b, jar, writes } = cookieJar();
    jar.set('auth_token', 'untouched');
    assert.equal(siteState(b), 'ask');
    assert.equal(saveChoice(b, true), 'on');
    assert.ok(writes.some(s => s.includes('gr_choice_v1=all') && s.includes('Max-Age=15552000')));
    assert.equal(saveChoice(b, false), 'essential');
    assert.equal(siteState(b), 'essential');
    assert.equal(jar.has('gr_search_v1'), false);
    assert.equal(jar.get('auth_token'), 'untouched');
});
test('old analytics ID alone cannot start tracking', () => {
    const { b, jar } = cookieJar();
    jar.set('gr_search_v1', id);
    assert.equal(siteState(b), 'ask');
    assert.equal(saveChoice(b, false), 'essential');
    assert.equal(jar.has('gr_search_v1'), false);
});
test('identifier rotation does not extend the 180-day choice', () => {
    const { b, jar, writes } = cookieJar();
    saveChoice(b, true);
    jar.delete('gr_search_v1');
    assert.equal(siteState(b), 'renew');
    assert.equal(saveChoice(b, true), 'on');
    assert.equal(writes.filter(s => s.startsWith('gr_choice_v1=')).length, 1);
});
test('privacy signals suppress prompting and override an earlier acceptance', () => {
    const { b, writes } = cookieJar();
    b.navigator.doNotTrack = '1';
    assert.equal(saveChoice(b, true), 'dnt');
    assert.equal(writes.length, 0);
    b.navigator.doNotTrack = '0';
    saveChoice(b, true);
    b.navigator.globalPrivacyControl = true;
    assert.equal(siteState(b), 'gpc');
    saveChoice(b, false);
    b.navigator.globalPrivacyControl = false;
    assert.equal(siteState(b), 'essential');
});
