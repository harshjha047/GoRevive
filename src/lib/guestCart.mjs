// Local references and display estimates only. The server prices the actual units.
export const guestKey = 'gorevive.guest-cart.v1';
export function parseGuest(raw) {
    try {
        const data = JSON.parse(raw);
        if (!Array.isArray(data)) return [];
        const unique = new Map();
        for (const item of data) {
            if (typeof item?.ref !== 'string' || !/^[a-f0-9]{24}$/.test(item.ref) ||
                typeof item.name !== 'string' || !Number.isFinite(item.price) || item.price <= 0) continue;
            unique.set(item.ref, { ref: item.ref, name: item.name.slice(0, 200),
                price: item.price, warranty: item.warranty === true });
            if (unique.size === 50) break;
        }
        return [...unique.values()];
    } catch { return []; }
}

export function addGuest(units, warranty) {
    const current = readGuest();
    const items = units.map(u => ({
        ref: u.guestRef, price: u.price, warranty,
        name: [u.model, u.specs?.processor, u.specs?.ram, u.specs?.storage, u.condition].filter(Boolean).join(' · '),
    }));
    if (current.length + items.length > 50) throw new Error('Sign in to add more than 50 units.');
    const raw = JSON.stringify([...current, ...items]);
    if (parseGuest(raw).length !== current.length + items.length) throw new Error('Refresh to check the selected units.');
    saveGuest([...current, ...items]);
}

export function readGuest() {
    return parseGuest(localStorage.getItem(guestKey));
}

export function saveGuest(rows) {
    localStorage.setItem(guestKey, JSON.stringify(rows));
    window.dispatchEvent(new Event(guestKey));
}

export function pendingUnits(review, cart) {
    const existing = new Set(cart.map(i => String(i.product.id)));
    return review.filter(row => row.id && !existing.has(String(row.id)));
}
