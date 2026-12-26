"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/utils/Context/AuthContext';
import { guestKey, readGuest } from '@/lib/guestCart.mjs';
import api from '@/lib/apiClient';
import { computeOrderTotals } from '@/lib/pricing';
import { useWarrantyIds, setWarranty } from '@/lib/warrantyStore';

const CartContext = createContext(undefined);

const idOf = (unitOrId) => String(typeof unitOrId === 'object' ? (unitOrId.serialNumber || unitOrId.id) : unitOrId);

const errorText = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

// One toast at a time for cart actions, with an optional button (Undo, Retry).
const CART_TOAST = 'cart-action';
function cartToast(kind, message, action) {
    const render = (t) => (
        <span className="flex items-center gap-3">
            <span>{message}</span>
            {action && (
                <button type="button" onClick={() => { toast.dismiss(t.id); action.run(); }}
                    className="shrink-0 font-bold text-[#1B5E3B] underline-offset-2 hover:underline">
                    {action.label}
                </button>
            )}
        </span>
    );
    const opts = { id: CART_TOAST, duration: kind === 'error' ? 6000 : 4500 };
    return kind === 'error' ? toast.error(render, opts) : toast.success(render, opts);
}

export const CartProvider = ({ children }) => {
    const [serverItems, setCartItems] = useState([]);
    const [loading, setLoading] = useState(true);
    // Optimistic changes still waiting for the server: unit id -> true.
    // The cart looks updated at once; if the server says no, they are undone.
    const [pendingAdd, setPendingAdd] = useState({});
    const [pendingRemove, setPendingRemove] = useState({});
    const markPending = useCallback((setter, ids, on) => setter((cur) => {
        const next = { ...cur };
        for (const id of ids) { if (on) next[id] = true; else delete next[id]; }
        return next;
    }), []);
    // What everyone sees: the server's cart minus removals still in flight.
    const cartItems = useMemo(
        () => serverItems.filter((i) => !pendingRemove[String(i.product.id)]),
        [serverItems, pendingRemove]
    );

    const { user, isAuthenticated, isInitializing } = useAuth();
    const userCode = user?.crm_party_code;
    const [guestItems, setGuestItems] = useState([]);
    useEffect(() => {
        const refresh = () => {
            try { setGuestItems(readGuest()); }
            catch { setGuestItems([]); }
        };
        refresh();
        window.addEventListener(guestKey, refresh);
        window.addEventListener('storage', refresh);
        return () => {
            window.removeEventListener(guestKey, refresh);
            window.removeEventListener('storage', refresh);
        };
    }, []);

    // Extended-warranty choices, limited to units actually in the cart.
    const savedWarrantyIds = useWarrantyIds(userCode);
    const warrantyIds = useMemo(() => {
        // Laptops only: the server marks each cart line as eligible or not.
        const eligible = new Set(cartItems.filter(i => i.product.warrantyEligible).map(i => String(i.product.id)));
        return savedWarrantyIds.filter(id => eligible.has(id));
    }, [savedWarrantyIds, cartItems]);

    const toggleWarranty = useCallback((unitId, enabled) => {
        setWarranty(userCode, [idOf(unitId)], enabled ?? !warrantyIds.includes(idOf(unitId)));
    }, [userCode, warrantyIds]);

    // Display totals. The amount actually charged is recalculated on the server
    // with the same function (lib/pricing.js).
    const totals = useMemo(() => computeOrderTotals(cartItems, 0, warrantyIds), [cartItems, warrantyIds]);

    const fetchServerCart = useCallback(async () => {
        if (!userCode) {
            setCartItems([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const response = await api.get('/cart');
            setCartItems(response.data?.success && Array.isArray(response.data.cart) ? response.data.cart : []);
        } catch (error) {
            console.error("Failed to sync cart:", error.message);
            setCartItems([]);
        } finally {
            setLoading(false);
        }
    }, [userCode]);

    // Re-load whenever the signed-in account changes (login, logout, switch).
    useEffect(() => {
        if (isInitializing) return;
        fetchServerCart();
    }, [isInitializing, fetchServerCart]);

    const updateCart = useCallback(async (ids, action, units) => {
        const expected = units?.every(u => u?.configuration)
            ? units.map(u => ({ id: idOf(u), configuration: u.configuration, price: u.price }))
            : undefined;
        const { data } = await api.post('/cart', { ids, action, expected });
        await fetchServerCart();
        if (!data?.success) throw new Error(data?.message || 'Cart update failed');
        return data;
    }, [fetchServerCart]);

    // Retry buttons call the latest version of these actions through this ref.
    const actions = useRef({});

    // Put units back after a removal (Undo), optimistically.
    const restoreUnits = useCallback(async (ids) => {
        markPending(setPendingAdd, ids, true);
        try {
            await updateCart(ids, 'P');
        } catch (err) {
            cartToast('error', errorText(err, 'Couldn\u2019t put that back. It may have been taken.'));
        } finally {
            markPending(setPendingAdd, ids, false);
        }
    }, [markPending, updateCart]);

    // Remove at once; confirm with the server; put back if it fails.
    const releaseUnits = useCallback(async (ids, message) => {
        markPending(setPendingRemove, ids, true);
        cartToast('success', message, { label: 'Undo', run: () => restoreUnits(ids) });
        try {
            await updateCart(ids, 'R');
        } catch (err) {
            cartToast('error', errorText(err, 'Couldn\u2019t update your cart. Check your connection and try again.'),
                { label: 'Retry', run: () => actions.current.release(ids, message) });
        } finally {
            markPending(setPendingRemove, ids, false);
        }
    }, [markPending, updateCart, restoreUnits]);

    // Add at once (count, buttons and stock update immediately); confirm with
    // the server; if it refuses, undo and say why, with Retry.
    const allocateUnits = useCallback(async (units, { warranty = false } = {}) => {
        const ids = units.map(idOf);
        // Record the warranty choice first; it only counts once the unit is in the cart.
        setWarranty(userCode, ids, warranty);
        markPending(setPendingAdd, ids, true);
        const n = ids.length;
        cartToast('success', n === 1 ? 'Added to cart' : `Added ${n} units to cart`,
            { label: 'Undo', run: () => releaseUnits(ids, n === 1 ? 'Removed from cart' : `Removed ${n} units`) });
        try {
            return await updateCart(ids, 'P', units);
        } catch (err) {
            cartToast('error', errorText(err, n === 1 ? 'Couldn\u2019t add to cart.' : 'Couldn\u2019t add those units.'),
                { label: 'Retry', run: () => actions.current.allocate(units, { warranty }) });
            return { success: false };
        } finally {
            markPending(setPendingAdd, ids, false);
        }
    }, [markPending, updateCart, userCode, releaseUnits]);

    useEffect(() => {
        actions.current = { release: releaseUnits, allocate: allocateUnits };
    }, [releaseUnits, allocateUnits]);

    const addToCart = useCallback(async (product, options = {}) => {
        if (!isAuthenticated) {
            toast.error("Please log in to add items to your cart.");
            return;
        }
        const id = idOf(product);
        if (cartItems.some(item => String(item.product.id) === id) || pendingAdd[id]) {
            toast.error("This specific unit is already in your cart.");
            return;
        }
        return allocateUnits([product], options);
    }, [cartItems, pendingAdd, isAuthenticated, allocateUnits]);

    const addMultipleToCart = useCallback(async (productsArray, options = {}) => {
        if (!isAuthenticated) return toast.error("Please log in.");
        return allocateUnits(productsArray, options);
    }, [isAuthenticated, allocateUnits]);

    const removeMultipleFromCart = useCallback(async (productIdsArray) => {
        if (!isAuthenticated) return;
        const ids = productIdsArray.map(idOf);
        return releaseUnits(ids, ids.length === 1 ? 'Removed from cart' : `Released ${ids.length} units`);
    }, [isAuthenticated, releaseUnits]);

    const removeFromCart = useCallback(async (productId) => {
        if (!isAuthenticated) return;
        return releaseUnits([idOf(productId)], 'Removed from cart');
    }, [isAuthenticated, releaseUnits]);

    const decrementCartQuantity = useCallback(async (product) => {
        const existing = cartItems.find(item => String(item.product.id) === idOf(product));
        if (!existing || existing.quantity <= 1 || !isAuthenticated) return;
        return toast.promise(updateCart([idOf(product)], 'M'), {
            loading: 'Updating quantity...',
            success: 'Quantity updated.',
            error: 'Failed to update quantity.',
        }).catch(() => {}); // error already shown by the toast
    }, [cartItems, isAuthenticated, updateCart]);

    // After an order completes, re-read the cart from the server (PHP clears
    // purchased units). On logout this simply empties local state.
    const clearCart = useCallback(() => {
        setCartItems([]);
        if (userCode) fetchServerCart();
    }, [userCode, fetchServerCart]);

    // Units in the cart, counting additions still on their way to the server.
    const cartIds = useMemo(() => new Set([
        ...cartItems.map((i) => String(i.product.id)),
        ...Object.keys(pendingAdd),
    ]), [cartItems, pendingAdd]);
    const pendingAddCount = Object.keys(pendingAdd).filter((id) => !serverItems.some((i) => String(i.product.id) === id)).length;

    const value = useMemo(() => ({
        cartItems,
        cartIds,
        guestItems,
        cartCount: isAuthenticated ? totals.units + pendingAddCount : guestItems.length,
        cartSubtotal: totals.subtotal,
        cartTotals: totals,
        warrantyIds,
        toggleWarranty,
        loading,
        refreshCart: fetchServerCart,
        addToCart,
        removeFromCart,
        decrementCartQuantity,
        addMultipleToCart,
        removeMultipleFromCart,
        clearCart,
    }), [guestItems, isAuthenticated, cartItems, cartIds, pendingAddCount, totals, warrantyIds, toggleWarranty, loading, fetchServerCart, addToCart, removeFromCart, decrementCartQuantity, addMultipleToCart, removeMultipleFromCart, clearCart]);

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
};
