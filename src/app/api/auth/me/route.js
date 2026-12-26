import { authTrace } from '../../../../lib/server/authTrace.mjs';
import { checkoutIdentity } from '@/lib/server/buyer.mjs';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/session';

import { vercelCity } from '@/lib/deliveryLocation.mjs';

export async function GET(request) {
    const cityHint = process.env.VERCEL === '1' ? vercelCity(request?.headers) : '';
    const user = await getSessionUser();
    authTrace('me').identity('session.read', user);
    // Guests get 200 + null (not 401) so normal page loads don't log errors.
    if (!user) return NextResponse.json({ user: null, cityHint }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
    const { iat, exp, typ, ...safe } = user;
    return NextResponse.json({ user: { ...safe, ...checkoutIdentity(user) }, cityHint }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
}
