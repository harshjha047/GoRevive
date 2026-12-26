"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '@/lib/apiClient';

const DashboardContext = createContext(undefined);

const PRIORITY_BRANDS = { apple: 1, dell: 2, hp: 3 };

const sortBrands = (products) =>
    [...new Set(products.map(p => p.brand).filter(Boolean))].sort((a, b) => {
        const rankA = PRIORITY_BRANDS[a.toLowerCase()] || 99;
        const rankB = PRIORITY_BRANDS[b.toLowerCase()] || 99;
        return rankA !== rankB ? rankA - rankB : a.localeCompare(b);
    });

const readCache = (key) => {
    try {
        const raw = sessionStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const writeCache = (key, value) => {
    try {
        sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* storage full or blocked — not important */
    }
};

/**
 * Catalogue + banners, loaded only when a page actually uses them
 * (home and product listing). Pages like About or the policies no longer
 * download the whole inventory.
 */
export const DashboardProvider = ({ children }) => {
    const [bannerData, setBannerData] = useState([]);
    const [productData, setProductData] = useState([]);
    const [hasProductSnapshot, setHasProductSnapshot] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingBanners, setIsLoadingBanners] = useState(true);
    // The product list couldn't be fetched (offline, server down). Retried automatically.
    const [loadFailed, setLoadFailed] = useState(false);
    const started = useRef(false);

    const load = useCallback(async () => {
        if (started.current) return;
        started.current = true;

        // Prices are session-specific. Only banners can reuse browser storage.
        const cachedBanners = readCache('gorevive_banners');
        if (Array.isArray(cachedBanners)) {
            setBannerData(cachedBanners);
            setIsLoadingBanners(false);
        }

        // ...then refresh in the background.
        const [bannerRes, productRes] = await Promise.all([
            api.get('/dashboard/banners').catch(() => null),
            api.get('/products').catch(() => null),
        ]);

        if (Array.isArray(bannerRes?.data?.banners)) {
            setBannerData(bannerRes.data.banners);
            writeCache('gorevive_banners', bannerRes.data.banners);
        }
        if (productRes?.data?.success && Array.isArray(productRes.data.products) &&
            productRes.data.products.every(p => Array.isArray(p?.offers))) {
            setProductData(productRes.data.products);
            setHasProductSnapshot(true);
            setLoadFailed(false);
        } else {
            setLoadFailed(true);
        }
        setIsLoadingBanners(false);
        setIsLoading(false);
    }, []);

    // Load again on request ("Try again"), and by itself while it keeps failing:
    // as soon as the connection comes back, and every 20 seconds meanwhile.
    const retry = useCallback(() => {
        started.current = false;
        return load();
    }, [load]);
    useEffect(() => {
        if (!loadFailed) return undefined;
        window.addEventListener('online', retry);
        const timer = setInterval(() => { if (navigator.onLine !== false) retry(); }, 20000);
        return () => {
            window.removeEventListener('online', retry);
            clearInterval(timer);
        };
    }, [loadFailed, retry]);

    const uniqueCategories = useMemo(() => [...new Set(productData.map(p => p.category).filter(Boolean))], [productData]);
    const uniqueBrands = useMemo(() => sortBrands(productData), [productData]);

    const value = useMemo(() => ({
        bannerData,
        productData,
        hasProductSnapshot,
        uniqueCategories,
        uniqueBrands,
        isLoading,
        isLoadingBanners,
        loadFailed,
        load,
        retry,
    }), [bannerData, productData, hasProductSnapshot, uniqueCategories, uniqueBrands, isLoading, isLoadingBanners, loadFailed, load, retry]);

    return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
};

export const useDashboard = (enabled = true) => {
    const context = useContext(DashboardContext);
    if (context === undefined) {
        throw new Error('useDashboard must be used within a DashboardProvider');
    }
    const { load } = context;
    useEffect(() => { if (enabled) load(); }, [enabled, load]);
    return context;
};
