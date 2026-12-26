import { authTrace } from '../../../../lib/server/authTrace.mjs';
import { registration, consumerConfig } from '@/lib/server/buyer.mjs';
import { NextResponse } from 'next/server';
import { phpPost, isTrue } from '@/lib/server/php';
import { startOtpChallenge, setOtpCookie, normalizeMobile } from '@/lib/server/otp';
import { rateLimit, clientIp } from '@/lib/server/rateLimit';

// Only these fields are forwarded to PHP; anything else in the body is ignored.
const ALLOWED = ['name', 'email', 'state', 'city', 'address_1', 'address_2', 'pincode', 'pancard', 'gst_no'];

export async function POST(request) {
    const trace = authTrace('register');
    trace.step('start');
    try {
        const body = await request.json();
        const mobile = normalizeMobile(body.telephone);
        if (mobile.length !== 10) {
            trace.step('invalid-mobile');
            return NextResponse.json({ success: false, message: 'Enter a valid 10-digit mobile number.' }, { status: 400 });
        }

        const limit = rateLimit(`register:ip:${await clientIp()}`, 10, 60 * 60 * 1000);
        if (!limit.ok) {
            trace.step('rate-limited');
            return NextResponse.json({ success: false, message: 'Too many attempts. Please try again later.' }, { status: 429 });
        }

        const userData = Object.fromEntries(ALLOWED.map((k) => [k, String(body[k] ?? '').trim()]));
        if (body.accountType === 'individual' && !consumerConfig()) {
            trace.step('rejected');
            return NextResponse.json({ success: false, message: 'Individual registration is currently unavailable.' }, { status: 503 });
        }
        const profile = registration(body.accountType, userData);
        if (!profile) {
            trace.step('invalid-profile');
            return NextResponse.json({ success: false, message: 'Check your account type, contact details and address.' }, { status: 400 });
        }
        const registrationBody = {
            ...profile,
            telephone: mobile,
            password: 'N/A',
            create_date: new Date().toISOString().split('T')[0],
            client_id: '0',
            createdBy: 'WEB',
        };
        trace.registration(body.accountType, registrationBody);
        const payload = await phpPost('customer_register.php', registrationBody);
        trace.reply('register.reply', payload, isTrue(payload) && Number(payload?.code) === 200);

        if (!isTrue(payload) || Number(payload?.code) !== 200) {
            trace.step('rejected');
            return NextResponse.json({ success: false, message: payload?.message || 'Registration failed. Please try again.' }, { status: 400 });
        }

        // A new account still has to prove it owns the number: send an OTP.
        const { next, challenge } = await startOtpChallenge(mobile, trace);
        trace.step(next === 'otp' ? 'challenge.ready' : 'registration.required');
        const response = NextResponse.json({ success: true, next });
        if (challenge) setOtpCookie(response, challenge);
        return response;
    } catch {
        trace.step('failed');
        console.error('[auth] register failed');
        return NextResponse.json({ success: false, message: 'Registration failed. Please try again.' }, { status: 500 });
    }
}
