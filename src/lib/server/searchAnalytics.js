import 'server-only';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { getDb, isMongoConfigured } from './mongo';
import { validId } from '../searchMetrics';
import { attribute } from './searchAttribution';

export const enabled = () => process.env.NEXT_PUBLIC_SEARCH_ANALYTICS === 'true' &&
    process.env.SEARCH_ANALYTICS_ENABLED === 'true' &&
    (process.env.SEARCH_ANALYTICS_SECRET || '').length >= 32 && isMongoConfigured();

export async function analyticsSession() {
    if (!enabled()) return null;
    const h = await headers();
    if (h.get('sec-gpc') === '1' || h.get('dnt') === '1') return null;
    const jar = await cookies();
    if (jar.get('gr_choice_v1')?.value !== 'all') return null;
    const session = jar.get('gr_search_v1')?.value;
    return validId(session) ? session : null;
}

let initialized;
export async function searchCollection() {
    if (!initialized) {
        initialized = (async () => {
            const collection = (await getDb()).collection('search_events_v1');
            await collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 30 * 86400 });
            await collection.createIndex({ match: 1, createdAt: -1 });
            await collection.createIndex({ match: 1, buyer: 1, cartAt: -1 });
            return collection;
        })().catch(error => { initialized = undefined; throw error; });
    }
    return initialized;
}

export async function scheduleConversion(action, codes, account) {
    try {
        if (!enabled() || !codes.length) return;
        const session = await analyticsSession();
        if (!session) return;
        const now = new Date();
        after(async () => {
            try {
                await attribute(await searchCollection(), action, codes, session, account,
                    process.env.SEARCH_ANALYTICS_SECRET, now);
            } catch { console.warn('Search conversion recording unavailable'); }
        });
    } catch { /* Never turn a completed order or cart update into a failure. */ }
}
