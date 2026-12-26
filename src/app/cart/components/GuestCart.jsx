'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import api from '@/lib/apiClient';
import { useAuth } from '@/components/utils/Context/AuthContext';
import { useCart } from '@/components/utils/Context/CartContext';
import { pendingUnits, readGuest, saveGuest } from '@/lib/guestCart.mjs';
import { setWarranty } from '@/lib/warrantyStore';
import { warrantyPrice } from '@/lib/warranty';

const money = n => '₹' + n.toLocaleString('en-IN');

export default function CartContent({ children }) {
    const { guestItems, loading } = useCart();
    if (loading) return <div className="py-16 text-center" role="status">Loading your cart…</div>;
    return guestItems.length ? <GuestCart items={guestItems} /> : children;
}

function GuestCart({ items }) {
    const { user } = useAuth();
    const { refreshCart, cartItems } = useCart();
    const [review, setReview] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const lock = useRef(false);
    const key = JSON.stringify(items.map(i => i.ref));
    useEffect(() => {
        if (!user) return;
        let active = true;
        api.post('/cart/preview', { refs: JSON.parse(key) })
            .then(({ data }) => { if (active) setReview({ key, rows: data.rows }); })
            .catch(() => { if (active) setError('Could not check stock. Reload this page to retry.'); });
        return () => { active = false; };
    }, [key, user]);
    const ready = review?.key === key;
    const rows = items.map((item, i) => {
        const live = ready ? review.rows[i] : null;
        return { ...item, ...live, unavailable: ready && !live.id,
            changed: live?.id && live.price !== item.price,
            warranty: item.warranty && (!live || live.warrantyEligible) };
    });
    const total = rows.reduce((sum, r) => r.unavailable ? sum : sum + r.price + (r.warranty ? warrantyPrice(r.price) : 0), 0);

    async function merge() {
        if (lock.current || !ready) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            const before = await api.get('/cart');
            if (!before.data.success) throw new Error();
            const pending = pendingUnits(rows, before.data.cart);
            if (pending.length) {
                const expected = pending.map(({ id, price, configuration }) => ({ id, price, configuration }));
                await api.post('/cart', { ids: pending.map(r => r.id), action: 'P', expected });
            }
            // A 207 or an ambiguous write must not clear unconfirmed selections.
            const after = await api.get('/cart');
            if (!after.data.success) throw new Error();
            const confirmed = rows.filter(r => r.id && after.data.cart.some(i =>
                String(i.product.id) === String(r.id) && i.quantity === 1 && i.product.price === r.price &&
                i.product.isStock === 'Available'));
            const ids = new Set(confirmed.map(r => r.ref));
            setWarranty(user.crm_party_code, confirmed.filter(r => r.warranty).map(r => r.id), true);
            saveGuest(readGuest().filter(r => !ids.has(r.ref)));
            if (confirmed.length < rows.length) setError('Only confirmed devices were transferred. Check the remaining items below.');
            await refreshCart();
        } catch (e) {
            setError(e.response?.data?.message || 'Could not confirm all units. Your local selection is saved. Reload to retry.');
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return <section className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-3xl font-bold">{user ? 'Review items from this device' : 'Your cart'}</h1>
        <p className="my-4 text-sm text-slate-600">{user
            ? 'Check your account prices. Devices already in your cart will not be added twice.'
            : 'Saved on this device. Sign in at checkout to confirm prices and availability. Stock is not reserved.'}</p>
        <div className="divide-y rounded-2xl border border-slate-200 bg-white px-5">
            {rows.map(r => <div key={r.ref} className="flex items-center justify-between gap-4 py-5">
                <div><b>{r.name}</b>
                    {r.warranty && <p>Extended warranty +{money(warrantyPrice(r.price))}</p>}
                    {r.changed && <p className="text-amber-800">Price changed since selection</p>}
                    {r.id && cartItems.some(i => String(i.product.id) === String(r.id)) && <p>Already in account cart</p>}
                </div>
                <div className="text-right"><b>{r.unavailable ? 'Unavailable' : money(r.price)}</b>
                    <button disabled={busy} className="block text-sm text-red-700" onClick={() => {
                        try { saveGuest(readGuest().filter(i => i.ref !== r.ref)); setError(''); }
                        catch { setError('Please allow browser storage to edit your selection.'); }
                    }}>{user ? 'Discard from this device' : 'Remove'}</button></div>
            </div>)}
        </div>
        <p className="my-5 font-semibold">Selected items · {money(total)} before discounts, GST and delivery</p>
        {error && <p role="alert" className="mb-4 text-red-700">{error}</p>}
        {user ? <button onClick={merge} disabled={busy || !ready || !rows.some(r => r.id)}
            className="rounded-full bg-green-950 px-6 py-3 text-white disabled:opacity-50">
            {busy ? 'Checking your cart…' : 'Confirm available items and review cart'}</button>
            : <Link className="inline-block rounded-full bg-green-950 px-6 py-3 text-white" href="/login?next=/cart">Continue to checkout</Link>}
        <Link className="inline-block p-4 text-green-800" href="/products">Continue shopping</Link>
    </section>;
}
