import { createMatcher } from '@/lib/server/workloadVectors';
import { validPhrase } from '@/lib/semantic/phrase';
import profiles from '@/lib/semantic/workloads.json';
import { clientIp, rateLimit } from '@/lib/server/rateLimit';

export const runtime = 'nodejs';
const match = createMatcher(profiles);
const reply = (key = null, status = 200) =>
    Response.json({ key }, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request) {
    if (process.env.SEARCH_LOCAL_EMBEDDINGS !== 'true') return reply();
    try {
        const origin = new URL(process.env.NODE_ENV === 'development' ? request.url :
            process.env.NEXT_PUBLIC_SITE_URL || request.url).origin;
        if (request.headers.get('origin') !== origin) return reply(null, 403);
        if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(null, 415);
        const length = Number(request.headers.get('content-length'));
        if (!Number.isSafeInteger(length) || length < 1 || length > 512) return reply(null, 413);
        if (!rateLimit('workload:' + await clientIp(), 20, 60000).ok) return reply(null, 429);
        const data = await request.json().catch(() => null);
        if (!validPhrase(data?.phrase)) return reply(null, 400);
        return reply(await match(data.phrase));
    } catch {
        return reply();
    }
}
