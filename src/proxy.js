import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

// Pages that need a signed-in user.
const PROTECTED = ['/dashboard', '/order', '/checkout', '/cart'];

// Host redirect is opt-in so preview/staging domains keep working.
const canonicalHost = () => {
    if (process.env.ENFORCE_CANONICAL_HOST !== 'true') return null;
    try {
        return process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    } catch {
        return null;
    }
};

async function hasValidSession(request) {
    const token = request.cookies.get('auth_token')?.value;
    if (!token || !process.env.JWT_SECRET) return false;
    try {
        const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET));
        return payload.typ === 'session' && Boolean(payload.crm_party_code);
    } catch {
        return false;
    }
}

// CORS for /api only. CORS_ALLOWED_ORIGINS is a comma-separated list of exact
// origins (e.g. http://localhost:8081 for the Expo web app). Unlisted origins
// get no CORS headers, so the browser blocks them.
function corsHeaders(request) {
    const origin = request.headers.get('origin');
    const allowed = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean);
    if (!origin || !allowed.includes(origin)) return null;
    return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' };
}

export async function proxy(request) {
    const url = request.nextUrl;
    const isApi = url.pathname.startsWith('/api/');
    const cors = isApi ? corsHeaders(request) : null;

    // 0. Answer allowed preflights before any redirect or auth check.
    if (cors && request.method === 'OPTIONS') {
        return new NextResponse(null, {
            status: 204,
            headers: {
                ...cors,
                'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
                'Access-Control-Max-Age': '600',
                Vary: 'Origin',
            },
        });
    }

    // 1. Enforce HTTPS and one canonical host (e.g. www.gorevive.in).
    // Opt-in with ENFORCE_HTTPS=true: it relies on the load balancer / reverse
    // proxy sending X-Forwarded-Proto: https. If it doesn't, every request would
    // redirect forever, so only switch this on once that header is confirmed.
    if (process.env.ENFORCE_HTTPS === 'true') {
        const proto = request.headers.get('x-forwarded-proto');
        const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
        const wantedHost = canonicalHost();
        const wrongProto = proto && proto !== 'https';
        const wrongHost = wantedHost && host && host !== wantedHost && !host.startsWith('localhost');
        if (wrongProto || wrongHost) {
            const target = new URL(url.pathname + url.search, `https://${wrongHost ? wantedHost : host}`);
            return NextResponse.redirect(target, 308);
        }
    }

    // 2. Signed-out users can't open account pages.
    if (PROTECTED.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) {
        if (!(await hasValidSession(request))) {
            const login = new URL('/login', request.url);
            login.searchParams.set('next', url.pathname);
            return NextResponse.redirect(login);
        }
    }

    const response = NextResponse.next();
    if (isApi) {
        // Applied to the route's final response, success or error.
        response.headers.append('Vary', 'Origin');
        if (cors) Object.entries(cors).forEach(([k, v]) => response.headers.set(k, v));
    }
    return response;
}

export const config = {
    // Skip static files, images and Next internals.
    matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|css|js|woff2?)$).*)'],
};
