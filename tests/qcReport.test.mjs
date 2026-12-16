import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { inspection, deviceDetails } from '../src/lib/qcReport.js';

const host = 'https://images.example.org';
const read = rows => inspection(rows, 'ABC123', host);
const record = {
    raw: { model: 'DELL LATITUDE 3420', cpu_core: 'Intel Core i7', cpu_gen: '11th Gen',
        Stock_Type: 'B', brand_warranty_till_date:'0000-00-00', purchase_price: 29000, Ret_Price:37000 },
    unit: { condition:'B', brand:'Dell', category:'Laptop', specs: {processor:'Intel Core i5', ram:'16GB',storage:'512GB SSD'} },
};

test('exact serial inventory fields take priority without leaking cost or placeholder warranty', () => {
    const device = deviceDetails(record);
    assert.equal(device.grade, 'B');
    assert.equal(Object.fromEntries(device.specs).Processor, 'Intel Core i7 11th Gen');
    assert.doesNotMatch(JSON.stringify(device), /29000|37000|0000-00-00|i5/);
    assert.equal(deviceDetails(undefined), null);
});

test('each result counts once, preserving ambiguous answers, notes and missing checks', () => {
    const report = read([null, {}, {name:'USB',rmk:'OK'}, {name:'Dent',rmk:'Yes'},
        {name:'Power',rmk:'Not working'}, {name:'Camera'}, {name:'Fingerprint',rmk:'N/A'},
        {rmk:'Scratch near hinge'}, {name:'Bluetooth',rmk:'No'}, {name:'Battery',rmk:'84%'}]);
    assert.deepEqual(report.counts, {pass:1, issue:1, missing:1, review:4, na:1});
    assert.equal(report.checks.length,8);
    assert.equal(report.checks[5].result,'Scratch near hinge');
});
test('all numbered photos are collected across rows and deduplicated', () => {
    const report = read([{image1:'a.jpg', image2:'  '},{image7:'b.jpg', image_8:'a.jpg',
        image9:'https://elsewhere.example/image.jpg', image10:'javascript:alert(1)'}]);
    assert.deepEqual(report.photos,[host+'/a.jpg',host+'/b.jpg']);
    assert.deepEqual(report.checks,[]);
});
test('only supplied readings are displayed with no inferred values or fake dates', () => {
    assert.deepEqual(read([{battery:'OK',qc_date:'0000-00-00'}]).details, []);
    assert.deepEqual(read([{battery_health:'83%',battery_cycles:0},{battery_health:'83%'}]).details,
        [['Battery health','83%'],['Battery cycles','0']]);
});
test('a different serial cannot contribute checks or images', () => {
    assert.throws(()=>read([{imei:'ABC123',name:'Display'},{serial_number:'XYZ123',image1:'x.jpg'}]), /mismatch/);
});
test('buyer route returns a bounded report even without current stock', async () => {
    const mocks = new Map([
        ['next/server','export const NextResponse = Response'],
        ['@/lib/server/php','export const phpPost = async () => ({data:globalThis.qcRows}), isTrue = () => true'],
        ['@/lib/server/cache','export const cached = (key, ttl, load) => load()'],
        ['@/lib/server/inventory','export const getUnitsByIds = async () => {throw new Error("offline")}'],
        ['@/lib/site','export const IMAGE_HOST = "https://images.example.org"'],
    ]);
    const hook = registerHooks({resolve(name, context, next) {
        if (mocks.has(name)) return {url:'data:text/javascript,'+encodeURIComponent(mocks.get(name)),shortCircuit:true};
        if (name === '@/lib/qcReport') return next(new URL('../src/lib/qcReport.js', import.meta.url).href, context);
        return next(name, context);
    }});
    try {
        const { GET } = await import('../src/app/api/qc/route.js');
        const get = query => GET({url:'https://example.org/api/qc?imei='+query});
        globalThis.qcRows = [{name:'LCD',rmk:'OK',purchase_price:999,private_note:'secret'}];
        const response = await get('ABC123&view=buyer');
        const buyer = await response.json();
        assert.equal(buyer.device, null);
        assert.equal(buyer.counts.pass,1);
        assert.doesNotMatch(JSON.stringify(buyer), /secret|999/);
        assert.equal(response.headers.get('cache-control'),'private, no-store');
        assert.deepEqual((await (await get('ABC123')).json()).data,globalThis.qcRows);
        assert.equal((await get('bad')).status,400);
        globalThis.qcRows = [];
        assert.equal((await get('ABC123&view=buyer')).status,404);
    } finally {
        hook.deregister();
        delete globalThis.qcRows;
    }
});
