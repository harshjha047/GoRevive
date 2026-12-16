import { createHmac } from 'node:crypto';

export function digest(secret, ...parts) {
    return createHmac('sha256', secret).update(JSON.stringify(parts)).digest('hex');
}

export function makeEvent(event, session, secret, product, now = new Date()) {
    const view = digest(secret, 'view', session, event.view);
    const doc = {
        _id: digest(secret, view, event.kind, event.slug || event.change || ''),
        view, kind: event.kind, count: event.count, topic: event.topic, createdAt: now,
    };
    if (event.kind === 'alternative') doc.change = event.change;
    if (event.kind === 'click') {
        if (!product || product.slug !== event.slug) return null;
        doc.source = event.source;
        doc.position = event.position;
        doc.product = product.slug;
        if (product.model_code) doc.match = digest(secret, 'model', session, String(product.model_code));
    }
    return doc;
}

// Only server-confirmed actions can update a click. The reporting unit is
// a converted search view, not order count, units sold, or revenue.
export async function attribute(collection, action, codes, session, account, secret, now = new Date()) {
    if (!account || !['cart', 'purchase'].includes(action)) return;
    const buyer = digest(secret, 'buyer', session, String(account));
    const since = new Date(now.getTime() - 30 * 60 * 1000);
    const window = { $gte: since, $lte: now };
    const operations = [...new Set(codes.filter(Boolean).map(String))].map(code => {
        const match = digest(secret, 'model', session, code);
        const purchase = action === 'purchase';
        const filter = purchase ? { match, buyer, cartAt: window } : { match, createdAt: window };
        const sort = purchase ? { cartAt: -1, createdAt: -1 } : { createdAt: -1 };
        const changes = purchase ? { purchased: true } : { buyer, cartAt: now };
        return () => collection.findOneAndUpdate(filter, { $set: changes }, { sort, projection: { _id: 1 } });
    });
    for (let i = 0; i < operations.length; i += 4) {
        await Promise.all(operations.slice(i, i + 4).map(run => run()));
    }
}
