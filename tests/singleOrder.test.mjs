import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Exercise server order creation without contacting the CRM or a gateway.
const mocks = new Map([
    ['server-only', 'export {}'],
    ['./searchAnalytics', 'export const scheduleConversion = async () => {}'],
    ['./php', 'export const isTrue = () => true, phpPost = (...args) => globalThis.orderTestPhp(...args)'],
    ['@/lib/site', 'export const imageUrl = () => null; export const photoUrl = () => null'],
    ['@/lib/server/debug', 'export const dlog = () => {}'],
    ['./inventory', 'export const getCartCategoryResolver = async () => () => "Laptop"'],
    ['./kyc', 'export const fetchKycState = async () => ({state:"uploaded"})'],
    ['@/lib/kyc', 'export const kycAllowsOrder = () => true'],
    ['./checkoutLog', 'export const logStep = async () => {}, fileLogOn = false'],
]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (mocks.has(name)) return {url:'data:text/javascript,' + encodeURIComponent(mocks.get(name)), shortCircuit:true};
        if (name === './warranty' || name === '@/lib/warranty') return next(new URL('../src/lib/warranty.js', import.meta.url).href, context);
        if (name === '@/lib/pricing') return next(new URL('../src/lib/pricing.js', import.meta.url).href, context);
        return next(name,context);
    },
});
const { createOrder } = await import('../src/lib/server/orders.js');
const { MIN_ORDER_UNITS, computeOrderTotals } = await import('../src/lib/pricing.js');
hooks.deregister();

test('single-device checkout and bulk discount boundaries', () => {
    assert.equal(MIN_ORDER_UNITS,1);
    for (const qty of [0,1,2,3,4,5,9,10,11]) {
        const t = computeOrderTotals([{product:{id:'a',price:10000},quantity:qty}]);
        assert.equal(t.units >= MIN_ORDER_UNITS,qty > 0);
        assert.equal(t.discount,qty >= 10 ? qty * 300 : 0);
    }
});

test('one available serial reaches the PO, empty or sold-out carts do not', async t => {
    const sent = [];
    const line = {productId:'test-unit', model_code:'3420', productQty:1, price:33500, stock_qty:1, isStock:'Available'};
    let rows = [];
    globalThis.orderTestPhp = async (endpoint, body) => {
        if (endpoint === 'view_cart.php') return {data:{cartdata:rows}};
        if (endpoint === 'get_customer_ledger.php') return {data:[]};
        assert.equal(endpoint,'POCreate.php');
        sent.push(body.POJSON);
        return {status:'true'};
    };
    t.after(() => { delete globalThis.orderTestPhp; });
    const submit = (warrantyIds = []) => createOrder({crm_party_code:'test',address1:'test',customer_group:'Retailer'},
        {addressId:'default-profile-address', gateway:'test', warrantyIds});
    await assert.rejects(submit(), /empty/);
    rows = [{...line,isStock:'Sold'}];
    await assert.rejects(submit(), /no longer available/);
    assert.equal(sent.length,0);
    rows = [line];
    assert.equal((await submit()).payable,33500);
    assert.equal(sent[0].tot_qnty,1);
    assert.equal(sent[0].order_details[0].imei,'test-unit');
    assert.equal((await submit(['test-unit'])).payable,36180);
});
