import { rateLimit, clientIp } from '@/lib/server/rateLimit';
import { getPriceTier } from '@/lib/server/session';
import { getProductBundles } from '@/lib/server/inventory';
import { validateEvent } from '@/lib/searchMetrics';
import { makeEvent } from '@/lib/server/searchAttribution';
import { analyticsSession, searchCollection } from '@/lib/server/searchAnalytics';

const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
    try {
        const session = await analyticsSession();
        if (!session) return reply(204);
        const origin = new URL(process.env.NODE_ENV === 'development'
            ? request.url : process.env.NEXT_PUBLIC_SITE_URL || request.url).origin;
        if (request.headers.get('origin') !== origin) return reply(403);
        if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415);
        const length = Number(request.headers.get('content-length'));
        if (!Number.isInteger(length) || length < 1 || length > 2048) return reply(413);
        if (!rateLimit('search:' + await clientIp(), 120, 60000).ok) return reply(429);
        const body = await request.json().catch(() => null);
        const event = validateEvent(body);
        if (!event) return reply(400);
        // Resolve the public slug against the authorised catalogue. Never accept
        // model codes, accounts, conversions, or amounts from the browser.
        let product;
        if (event.kind === 'click') {
            product = (await getProductBundles(await getPriceTier())).find(p => p.slug === event.slug);
        }
        const doc = makeEvent(event, session, process.env.SEARCH_ANALYTICS_SECRET, product);
        if (!doc) return reply(400);
        await (await searchCollection()).updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true });
        return reply(204);
    } catch {
        return reply(503);
    }
}
