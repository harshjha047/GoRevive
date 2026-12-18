function cleanCity(value) {
    if (typeof value !== 'string') return '';
    const city = value.trim().replace(/\s+/g, ' ');
    if (/^(unknown|null|undefined|n\/?a|none|not available)$/i.test(city)) return '';
    return city.length <= 50 && /^[\p{L}\p{M} .’'()-]+$/u.test(city) && /\p{L}/u.test(city) ? city : '';
}

// Approximate display hint only. Never infer a PIN, eligibility or shipping cost.
export function vercelCity(headers) {
    if (headers?.get('x-vercel-ip-country') !== 'IN') return '';
    try {
        return cleanCity(decodeURIComponent(headers.get('x-vercel-ip-city') || ''));
    } catch {
        return '';
    }
}

export function deliveryLocation(user, manual, cityHint) {
    const match = typeof manual === 'string' && /^(.{1,50}) ([1-9]\d{5})$/.exec(manual);
    if (match && cleanCity(match[1])) {
        return { city: cleanCity(match[1]), pin: match[2], source: 'manual' };
    }
    const city = cleanCity(user?.city);
    const pin = String(user?.pincode ?? '').trim();
    const validPin = /^[1-9]\d{5}$/.test(pin);
    if (city || validPin) return { city, pin: validPin ? pin : '', source: 'profile' };
    const hint = cleanCity(cityHint);
    return { city: hint, pin: '', source: hint ? 'estimated' : 'empty' };
}
