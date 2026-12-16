// Count distinct result views, not event volume. Repeated clicks on the same
// product in one view are already deduplicated by the ingestion key.
function counters() {
    return { views: 0, zero: 0, clicked: 0, alternatives: 0, carts: 0, purchases: 0 };
}
function bump(target, row) {
    target.views++;
    target.zero += Number(row.count === 0);
    target.clicked += Number(Boolean(row.click));
    target.alternatives += Number(Boolean(row.alternative));
    target.carts += Number(Boolean(row.cart));
    target.purchases += Number(Boolean(row.paid));
}
export function buildReport(views, clicks) {
    const total = counters();
    const topics = new Map();
    for (const row of views) {
        if (!row.result) continue;
        if (!topics.has(row.topic)) topics.set(row.topic, counters());
        bump(total, row);
        bump(topics.get(row.topic), row);
    }
    const rows = [...topics].map(([topic, stats]) => ({ topic, ...stats }));
    const top = key => rows.filter(r => r[key]).sort((a, b) => b[key] - a[key]).slice(0, 25);
    const percent = n => total.views ? (100 * n / total.views).toFixed(1) + '%' : '—';
    return {
        total: { ...total, 'zero rate': percent(total.zero), 'click rate': percent(total.clicked),
            'purchase rate': percent(total.purchases) },
        popular: top('views'), missing: top('zero'), clicks,
    };
}

export async function collect(collection, since, until) {
    const range = { createdAt: { $gte: since, $lt: until } };
    const flag = expression => ({ $max: { $cond: [expression, 1, 0] } });
    const hasCart = { $ne: [{ $ifNull: ['$cartAt', null] }, null] };
    const paid = { $eq: ['$purchased', true] };
    const options = { allowDiskUse: true, maxTimeMS: 30000 };
    const views = await collection.aggregate([
        { $match: { ...range, source: { $ne: 'suggestion' } } },
        { $group: {
            _id: '$view', topic: { $first: '$topic' }, count: { $first: '$count' },
            result: flag({ $eq: ['$kind', 'results'] }), click: flag({ $eq: ['$kind', 'click'] }),
            alternative: flag({ $eq: ['$kind', 'alternative'] }), cart: flag(hasCart), paid: flag(paid),
        } },
        { $project: { _id: 0 } },
    ], options).toArray();
    const clicks = await collection.aggregate([
        { $match: { ...range, kind: 'click' } },
        { $facet: {
            sources: [
                { $group: { _id: '$source', clicks: { $sum: 1 },
                    carts: { $sum: { $cond: [hasCart, 1, 0] } }, purchases: { $sum: { $cond: [paid, 1, 0] } } } },
                { $project: { _id: 0, source: '$_id', clicks: 1, carts: 1, purchases: 1 } },
            ],
            products: [
                { $group: { _id: '$product', clicks: { $sum: 1 }, rank: { $avg: '$position' },
                    carts: { $sum: { $cond: [hasCart, 1, 0] } }, purchases: { $sum: { $cond: [paid, 1, 0] } } } },
                { $sort: { clicks: -1 } }, { $limit: 25 },
                { $project: { _id: 0, product: '$_id', clicks: 1, 'avg position': { $round: ['$rank', 1] }, carts: 1, purchases: 1 } },
            ],
        } },
    ], options).next();
    return buildReport(views, clicks || { sources: [], products: [] });
}

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function table(title, rows) {
    const head = '<h2>' + title + '</h2>';
    if (!rows.length) return head + '<p>No recorded events in this period.</p>';
    const keys = Object.keys(rows[0]);
    const columns = keys.map(k => '<th>' + escape(k) + '</th>').join('');
    const body = rows.map(row => '<tr>' + keys.map(key => '<td>' + escape(row[key]) + '</td>').join('') + '</tr>').join('');
    return head + '<div><table><thead><tr>' + columns + '</tr></thead><tbody>' + body + '</tbody></table></div>';
}
export function html(report, days, until) {
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>GoRevive · Search performance</title><style>body{background:#f7faf8;color:#142f24;font:15px system-ui;margin:4vw auto;padding:0 3vw;max-width:1200px}h1{font-size:36px;letter-spacing:-1px}h2{margin:36px 0 10px;font-size:19px}div{overflow:auto;border-radius:12px;border:1px solid #d9e4db}table{background:white;width:100%;border-collapse:collapse}th,td{text-align:right;padding:12px;border-bottom:1px solid #eef2ef}th{white-space:nowrap;color:#fff;background:#185537;text-transform:capitalize}td:first-child,th:first-child{text-align:left}tr:hover{background:#edf7ef}p{line-height:1.6;color:#455e53}strong{color:#126638}</style>' +
        '<strong>GoRevive / Search</strong><h1>Search performance</h1><p>Previous ' + escape(days) + ' days ending ' + escape(until.toISOString()) + '</p>' +
        table('Results page', [report.total]) +
        '<p>Each view contributes at most once to each rate. A purchase means at least one attributed model reached invoice confirmation. These are search outcomes, not order totals.</p>' +
        table('Frequent search topics', report.popular) + table('Topics with zero results', report.missing) +
        '<p>Zero counts are views with no matching products. Topics combine similar searches and may include active filters.</p>' +
        table('Product clicks by source', report.clicks.sources) + table('Most clicked models', report.clicks.products) +
        '<p>Click tables include autocomplete selections. The results-page rates exclude them. All data covers opted-in traffic only.</p></html>';
}
