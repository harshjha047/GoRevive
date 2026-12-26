import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Exercise server order creation without contacting the CRM or a gateway.
const mocks = new Map([
    ['server-only', 'export {}'],
    ['next/server', 'export const NextResponse = Response'],
    ['@/lib/server/php', 'export const isTrue = () => true, phpPost = (...args) => globalThis.orderTestPhp(...args)'],
    ['@/lib/server/otp', 'export const normalizeMobile = n => n, startOtpChallenge = async () => ({next:"otp"}), setOtpCookie = () => {}'],
    ['@/lib/server/rateLimit', 'export const rateLimit = () => ({ok:true}), clientIp = async () => "test"'],
    ['./searchAnalytics', 'export const scheduleConversion = async () => {}'],
    ['./php', 'export const isTrue = () => true, phpPost = (...args) => globalThis.orderTestPhp(...args)'],
    ['@/lib/site', 'export const imageUrl = () => null; export const photoUrl = () => null'],
    ['@/lib/server/debug', 'export const dlog = () => {}'],
    ['./inventory', 'export const getCartCategoryResolver = async () => () => "Laptop", getUnitsByIds = async (ids, tier) => { globalThis.usedTier = tier; return globalThis.stock; }'],
    ['./kyc', 'export const fetchKycState = async () => globalThis.kyc'],

    ['./checkoutLog', 'export const logStep = async () => {}, fileLogOn = false'],
]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (name === '@/lib/server/buyer.mjs') return next(new URL('../src/lib/server/buyer.mjs', import.meta.url).href, context);
        if (mocks.has(name)) return {url:'data:text/javascript,' + encodeURIComponent(mocks.get(name)), shortCircuit:true};
        if (name === './warranty' || name === '@/lib/warranty') return next(new URL('../src/lib/warranty.js', import.meta.url).href, context);
        if (name === '@/lib/kyc') return next(new URL('../src/lib/kyc.js', import.meta.url).href, context);
        if (name === '@/lib/pricing') return next(new URL('../src/lib/pricing.js', import.meta.url).href, context);
        return next(name,context);
    },
});
const { createOrder } = await import('../src/lib/server/orders.js');
import { resolveGroup, buyerType, individual, registration, matchesCustomerCart } from '../src/lib/server/buyer.mjs';
import { parseGuest, pendingUnits } from '../src/lib/guestCart.mjs';

const profile = { name:'Sample', address_1:'Street', city:'Noida', state:'UP', pincode:'201301',
    email:'buyer@example.com', gst_no:'ignored', pancard:'ignored', customer_group_id:'Retailer' };

test('register route forwards Customer to PHP and requests mobile verification', async t => {
    const { POST } = await import('../src/app/api/auth/register/route.js');
    const sent = [];
    globalThis.orderTestPhp = async (endpoint, body) => {
        sent.push({endpoint,body});
        return {code:200};
    };
    t.after(() => { delete globalThis.orderTestPhp; });
    const request = accountType => POST({json:async () => ({
        ...profile, telephone:'9000000000', accountType, individual:true, price:1, client_id:'1', createdBy:'APP',
    })});
    assert.equal((await request('invalid')).status,400);
    assert.equal(sent.length,0);
    assert.equal((await (await request('individual')).json()).next,'otp');
    assert.equal(sent[0].endpoint,'customer_register.php');
    assert.equal(sent[0].body.customer_group_id,'Customer');
    assert.equal(sent[0].body.price,undefined);
    assert.equal(sent[0].body.gst_no,'');
    assert.equal((await request('business')).status,200);
    assert.equal(sent[1].body.customer_group_id,'Retailer');
    for (const {body} of sent) {
        assert.equal(body.client_id, '0');
        assert.equal(body.createdBy, 'WEB');
    }
});

test('registration maps both groups and removes business fields for individuals', () => {
    assert.deepEqual(registration('individual', profile, {}), {
        ...profile, customer_group_id:'Customer', gst_no:'', pancard:'',
    });
    for (const type of ['business', undefined]) {
        assert.equal(registration(type, {...profile, customer_group_id:'Customer'}, {}).customer_group_id,'Retailer');
    }
    assert.equal(registration('admin',profile,{}),null);
    for (const field of ['email','pincode','city','name','state','address_1']) {
        assert.equal(registration('individual',{...profile,[field]:''},{}),null);
    }
});

test('only a recognised signed-in CRM group qualifies for personal checkout', () => {
    const user = {crm_party_code:'sample',customer_group:' Customer '};
    assert.equal(individual(user,{}),true);
    assert.equal(individual(user,{RETAILER_GROUPS:'Retailer,customer'}),false);
    assert.equal(individual({...user, crm_party_code:''},{}),false);
    assert.equal(individual({...user,customer_group:'Retailer',individual:true},{}),false);
    assert.equal(individual(null,{}),false);
});

test('guest cart ignores malformed entries and strips extraneous fields', () => {
    const item = {ref:'a'.repeat(24),price:31000,name:'Laptop',warranty:true};
    assert.deepEqual(parseGuest('{'),[]);
    assert.deepEqual(parseGuest(JSON.stringify([null,item,{...item,id:'ignored'}, {...item,price:-1}])),[item]);
    assert.deepEqual(pendingUnits([{id:'1'},{id:'2'},{}],[{product:{id:1}}]),[{id:'2'}]);
});

const product = {id:'test-unit', model_code:'3420',price:39000,condition:'Grade B'};
const stock = new Map([[product.id,{unit:{...product,condition:'B'}}]]);
test('customer order requires one correctly priced matching serial per line', () => {
    const line = {product,quantity:1};
    assert.ok(matchesCustomerCart([line],stock));
    assert.ok(!matchesCustomerCart([line,line],stock));
    assert.ok(!matchesCustomerCart([{...line,quantity:2}],stock));
    for (const diff of [{id:'missing'},{price:37000},{model_code:'other'},{condition:'A'}]) {
        assert.ok(!matchesCustomerCart([{...line,product:{...product,...diff}}],stock));
    }
});

test('single-unit customer PO, price recheck before payment and business document gate', async t => {
    t.after(() => {
        hooks.deregister();
        for (const key of ['orderTestPhp','stock','kyc','usedTier']) delete globalThis[key];
    });
    globalThis.stock = stock;
    globalThis.kyc = {state:'missing'};
    const sent = [];
    let payments = 0;
    const line = {productId:product.id, model_code:'3420',productQty:1,price:39000,
        stock_qty:1,isStock:'Available',item_category:'B'};
    globalThis.orderTestPhp = async (endpoint, body) => {
        if (endpoint === 'view_cart.php') return {data:{cartdata:[line]}};
        if (endpoint === 'get_customer_ledger.php') return {data:[]};
        assert.equal(endpoint,'POCreate.php');
        sent.push(body.POJSON);
        return {status:'true'};
    };
    const submit = customer_group => createOrder({crm_party_code:'test',address1:'test',customer_group,individual:true},
        {addressId:'default-profile-address',gateway:'test'}, {beforePO:async () => {payments++;}});
    assert.equal((await submit('Customer')).payable,39000);
    assert.equal(globalThis.usedTier,'customer');
    assert.equal(sent[0].payment_remark,'B2C Website Order');
    line.price = 37000;
    await assert.rejects(submit('Customer'), /price has changed/);
    await assert.rejects(submit('Retailer'), /business documents/);
    for (const group of ['unknown','']) await assert.rejects(submit(group), /account type/);
    assert.equal(payments,1);
    assert.equal(sent.length,1);
    globalThis.kyc = {state:'approved'};
    assert.equal((await submit('Retailer')).payable,37000);
    assert.equal(sent[1].payment_remark,'B2B Website Order');
});

test('blank and numeric CRM IDs do not hide a recognised group label', () => {
    for (const id of ['', ' ', 0, 42, null, undefined]) {
        for (const name of ['Customer','Retailer']) {
            const customer_group = resolveGroup({customer_group_id:id,customer_group:name}, {});
            assert.equal(customer_group,name);
            assert.equal(buyerType({crm_party_code:'x',customer_group},{}),name === 'Customer' ? 'individual' : 'business');
        }
    }
});

test('unknown or conflicting group cannot open either checkout', () => {
    for (const user of [{customer_group_id:123},{customer_group_id:'Retailer',customer_group:'Customer'},
        {customer_group_id:'Customer',customer_group:'Retailer'}, {individual:true}]) {
        assert.equal(buyerType({crm_party_code:'x',...user},{}),'unknown');
    }
});

test('CRM customer type survives numeric IDs and session projection', () => {
    for (const field of ['Customer Type', 'customer_type', 'customerType', 'cust_type', 'customer_group_name']) {
        for (const group of ['Customer', 'Retailer']) {
            const record = { customer_group_id: '42', [field]: group };
            const customer_group = resolveGroup(record, {});
            assert.equal(customer_group, group);
            assert.equal(buyerType({crm_party_code:'test', customer_group},{}),
                group === 'Customer' ? 'individual' : 'business');
        }
    }
});

test('diagnostic reports field states only and conflicts stay blocked', async () => {
    const { groupDiagnostic } = await import('../src/lib/server/buyer.mjs');
    const record = {crm_party_code:'private', otp:'private', customer_group:'Retailer', customer_type:'Customer'};
    assert.equal(buyerType(record, {}), 'unknown');
    assert.deepEqual(groupDiagnostic({crm_party_code:'private', otp:'private', customer_group:'', customer_type:'private'}, {}),
        {fields:[{name:'customer_group',state:'empty'},{name:'customer_type',state:'unknown'}],resolved:'unknown'});
    assert.equal(buyerType({crm_party_code:'test',gst_no:'',accountType:'individual'}, {}),'unknown');
});
