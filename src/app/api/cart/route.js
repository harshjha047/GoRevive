import { NextResponse } from 'next/server';
import { phpPost, isTrue } from '@/lib/server/php';
import { getSessionUser, unauthorized, isRetailer } from '@/lib/server/session';
import { getServerCart } from '@/lib/server/orders';
import { scheduleConversion } from '@/lib/server/searchAnalytics';
import { matchesSnapshot } from '@/lib/productConfiguration';
import { getUnitsByIds } from '@/lib/server/inventory';

const ACTIONS = new Set(['P', 'R', 'M']); // P = add, R = remove, M = decrement
const MAX_UNITS_PER_REQUEST = 50;

// Local diagnostics only. Never log request bodies, free-text replies or identifiers.
const DEBUG_CART = process.env.NODE_ENV === 'development' && process.env.CART_DEBUG !== '0';

function cartTrace(method) {
    const request = DEBUG_CART ? crypto.randomUUID().slice(0, 8) : '';
    const start = performance.now();
    function log(stage, details = {}) {
        if (DEBUG_CART) console.log('[cart]', JSON.stringify({
            request, method, stage, elapsedMs: Math.round(performance.now() - start), ...details,
        }));
    }
    async function time(stage, run) {
        const begin = performance.now();
        let completed = false;
        try {
            const result = await run();
            completed = true;
            return result;
        } finally {
            log(stage, { ms: Math.round(performance.now() - begin), completed });
        }
    }
    return { log, time };
}

function replySummary(raw) {
    const p = raw?.response ?? raw;
    const message = typeof p?.message === 'string' ? p.message.trim().toLowerCase() : '';
    const reason = ['success', 'failed', 'out of stock', 'already in cart', 'not available',
        'removed successfully', 'added successfully', 'invalid token'].includes(message)
        ? message : /already|duplicate/.test(message) ? 'possible duplicate'
        : /reserv|allocat|lock/.test(message) ? 'mentions reservation or allocation'
        : /stock|available/.test(message) ? 'mentions availability' : message ? 'redacted' : 'absent';
    return {
        wrapped: raw?.response != null,
        status: /^(true|false|0|1|success|failed|ok|200)$/i.test(String(p?.status)) ? String(p.status) : 'other',
        code: /^\d{3}$/.test(String(p?.code)) ? String(p.code) : null,
        reason,
        dataType: Array.isArray(p?.data) ? 'array' : p?.data == null ? 'absent' : typeof p.data,
        rows: Array.isArray(p?.data) ? p.data.length : undefined,
        fields: ['reserved', 'reservation_id', 'expires_at', 'isStock', 'cart_count', 'qty']
            .filter(key => p?.[key] != null || p?.data?.[key] != null),
    };
}

export async function GET() {
    const { log, time } = cartTrace('GET');
    const user = await time('session', getSessionUser);
    if (!user) return unauthorized();

    try {
        const cart = await time('readCart', () => getServerCart(user.crm_party_code));
        log('cartSummary', {
            lines: cart.length,
            distinctUnits: new Set(cart.map(i => i.product.id)).size,
            availableLines: cart.filter(i => i.product.isStock === 'Available').length,
            nonSingleQuantities: cart.filter(i => i.quantity !== 1).length,
        });
        return NextResponse.json({ success: true, cart }, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (error) {
        console.error('Cart fetch error', { httpStatus: error?.response?.status ?? null });
        return NextResponse.json({ success: false, message: 'Could not load your cart.' }, { status: 500 });
    } finally {
        log('finished');
    }
}

/**
 * Body: { ids: string[] } or { id: string }, plus action 'P' | 'R' | 'M'.
 * Only unit IDs come from the browser. Price, model and seller are looked up
 * on the server, so a unit can't be added at a made-up price.
 */
export async function POST(request) {
    const { log, time } = cartTrace('POST');
    const user = await time('session', getSessionUser);
    if (!user) return unauthorized();

    try {
        const body = await request.json();
        const action = ACTIONS.has(body.action) ? body.action : 'P';
        const ids = [...new Set((body.ids || (body.id ? [body.id] : [])).map(String).filter(Boolean))];

        if (ids.length === 0 || ids.length > MAX_UNITS_PER_REQUEST) {
            return NextResponse.json({ success: false, message: 'Select between 1 and 50 units.' }, { status: 400 });
        }

        // Retailers are charged Ret_Price, customers Cust_Price.
        const tier = isRetailer(user) ? 'retailer' : 'customer';
        log('input', { action, defaulted: !ACTIONS.has(body.action), units: ids.length, snapshot: body.expected !== undefined });
        let lines;
        if (action === 'P') {
            const found = await time('inventory', () => getUnitsByIds(ids, tier));
            // A unit with no price for this user (e.g. Ret_Price 0) can't be bought.
            const missing = ids.filter((id) => !found.has(id) || !(found.get(id).unit.price > 0));
            if (missing.length) {
                log('unavailable', { count: missing.length });
                return NextResponse.json({ success: false, message: 'Some units are no longer available.', unavailable: missing }, { status: 409 });
            }
            if (!matchesSnapshot(ids, found, body.expected)) {
                log('snapshotMismatch');
                return NextResponse.json({ success: false, message: 'Configuration or price changed. Refresh and select units again.' }, { status: 409 });
            }
            lines = ids.map((id) => {
                const { unit, raw } = found.get(id);
                const purchase = Number(raw.purchase_price) > 0 ? Number(raw.purchase_price) : unit.price * 0.7;
                return { id, model_code: unit.model_code, condition: raw.Stock_Type || unit.condition, price: unit.price, purchase, seller: unit.seller_cod };
            });
        } else {
            // Removing: use what is already in this user's cart.
            const [cart, stock] = await Promise.all([
                time('readCart', () => getServerCart(user.crm_party_code)),
                time('inventory', () => getUnitsByIds(ids, tier)).catch(() => new Map()),
            ]);
            const inCart = new Map(cart.map((i) => [String(i.product.id), i.product]));
            lines = ids.filter((id) => inCart.has(id)).map((id) => {
                const p = inCart.get(id);
                // purchase_price is read server-side only and goes straight to PHP.
                const purchase = Number(stock.get(id)?.raw?.purchase_price) || p.price * 0.7;
                return { id, model_code: p.model_code, condition: p.condition, price: p.price, purchase, seller: p.seller_cod };
            });
            if (lines.length === 0) return NextResponse.json({ success: true, message: 'Nothing to remove.' });
        }

        const cartJSON = lines.map((l) => ({
            productid: l.id,
            model_code: String(l.model_code || ''),
            userid: String(user.crm_party_code),
            sessionid: String(user.crm_party_code),
            qty: '1',
            reqtype: action,
            stock_type: String(l.condition || ''),
            price: Number(l.price) || 0,
            purchase_price: Number(l.purchase || 0).toFixed(2),
            payment_mode: '',
            seller_cod: String(l.seller || 'GRWHDL001'),
            cod_charges: '',
            payment_remark: '',
        }));

        // One PHP call per unit, as the site did before, so each unit is
        // allocated or rejected on its own.
        const results = await time('writeBatch', () => Promise.all(
            cartJSON.map(async (line, index) => {
                const start = performance.now();
                const meta = () => ({ line: index + 1, ms: Math.round(performance.now() - start) });
                try {
                    const raw = await phpPost('add_to_cart.php', { cartJSON: [line] }, { raw: true });
                    const payload = raw?.response ?? raw;
                    const ok = isTrue(payload);
                    if (DEBUG_CART) log('add_to_cart.php', { ...meta(), ok, ...replySummary(raw) });
                    return { id: line.productid, ok, message: payload?.message };
                } catch (error) {
                    if (DEBUG_CART) log('writeError', {
                        ...meta(), httpStatus: error?.response?.status ?? null,
                        timeout: ['ECONNABORTED', 'ETIMEDOUT'].includes(error?.code),
                        ...replySummary(error?.response?.data),
                    });
                    return { id: line.productid, ok: false, message: 'Request failed' };
                }
            })
        ));
        if (action === 'P') {
            const accepted = lines.filter((_, i) => results[i].ok).map(line => line.model_code);
            await time('analytics', () => scheduleConversion('cart', accepted, user.crm_party_code));
        }
        const failed = results.filter((r) => !r.ok);
        log('summary', { action, accepted: results.length - failed.length, failed: failed.length });
        if (failed.length === 0) {
            return NextResponse.json({ success: true, message: results[0]?.message || 'Cart updated successfully' });
        }
        return NextResponse.json(
            { success: false, message: failed[0].message || 'Failed to update cart', failed: failed.map((f) => f.id) },
            { status: failed.length === results.length ? 400 : 207 }
        );
    } catch (error) {
        console.error('Cart update error', { httpStatus: error?.response?.status ?? null });
        return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
    } finally {
        log('finished');
    }
}
