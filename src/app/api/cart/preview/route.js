import { NextResponse } from 'next/server';
import { getSessionUser, unauthorized, isRetailer } from '@/lib/server/session';
import { resolveGuestUnits } from '@/lib/server/inventory';
import { isWarrantyEligible } from '@/lib/warranty';

export async function POST(request) {
    const user = await getSessionUser();
    if (!user) return unauthorized();
    const body = await request.json().catch(() => null);
    const refs = body?.refs;
    if (!Array.isArray(refs) || !refs.length || refs.length > 50 || new Set(refs).size !== refs.length ||
        refs.some(ref => typeof ref !== 'string' || !/^[a-f0-9]{24}$/.test(ref))) {
        return NextResponse.json({ message: 'Invalid guest cart.' }, { status: 400 });
    }
    const units = await resolveGuestUnits(refs, isRetailer(user) ? 'retailer' : 'customer');
    const rows = refs.map(ref => {
        const u = units.get(ref);
        if (!u) return { ref };
        return { ref, id: u.id, price: u.price, configuration: u.configuration,
            warrantyEligible: isWarrantyEligible(u.category),
            name: [u.model, u.specs.processor, u.specs.ram, u.specs.storage, u.condition].filter(Boolean).join(' · ') };
    });
    return NextResponse.json({ rows }, { headers: { 'Cache-Control': 'private, no-store' } });
}
