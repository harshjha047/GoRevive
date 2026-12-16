import { NextResponse } from 'next/server';
import { phpPost, isTrue } from '@/lib/server/php';
import { getUnitsByIds } from '@/lib/server/inventory';
import { deviceDetails, inspection } from '@/lib/qcReport';
import { IMAGE_HOST } from '@/lib/site';
import { cached } from '@/lib/server/cache';

const CACHE_HEADERS = { 'Cache-Control': 'public, max-age=300, s-maxage=3600' };

export async function GET(request) {
    const imei = (new URL(request.url).searchParams.get('imei') || '').trim();
    if (!/^[A-Za-z0-9-]{4,40}$/.test(imei)) {
        return NextResponse.json({ success: false, message: 'A valid IMEI / serial number is required' }, { status: 400 });
    }

    const buyer = new URL(request.url).searchParams.get('view') === 'buyer';
    try {
        // Only successful reports are cached; "not found" is re-checked each time.
        const { data, report } = await cached(`qc-report-v2:${imei}`, 5 * 60 * 1000, async () => {
            const payload = await phpPost('get_qc_details.php', { imei });
            if (isTrue(payload) && Array.isArray(payload?.data) && payload.data.length) {
                return { data: payload.data, report: inspection(payload.data, imei, IMAGE_HOST) };
            }
            throw Object.assign(new Error('QC not found'), { notFound: true, upstreamMessage: payload?.message });
        });
        if (buyer) {
            // A sold device may still have a report. Never substitute a sibling serial.
            const stock = await getUnitsByIds([imei]).catch(() => null);
            const device = deviceDetails(stock?.get(imei));
            return NextResponse.json({ success: true, serial: imei, device, ...report },
                { headers: { 'Cache-Control': 'private, no-store' } });
        }
        return NextResponse.json({ success: true, data }, { headers: CACHE_HEADERS });
    } catch (error) {
        if (error.notFound) {
            return NextResponse.json({ success: false, message: 'No QC record found.' }, { status: 404 });
        }
        console.error('QC fetch error:', error.message);
        return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
    }
}
