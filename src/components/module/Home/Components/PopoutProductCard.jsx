"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SmartImage from "@/components/utils/UI/SmartImage";
import { productPath } from "@/lib/slug";
import { withBrand } from "@/lib/site";

// Prices from /api/products are per unit before GST (the product page shows
// "/ unit + GST"). Change this one line if pricing moves to tax-inclusive.
export const PRICE_NOTE = "Per unit · excl. GST";
// Shown once under each row on phones. Keep in step with PRICE_NOTE.
export const ROW_PRICE_NOTE = "Prices per unit, excl. GST";

// Same threshold as the existing product cards.
const LOW_STOCK_LIMIT = 5;

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr = (n) => currency.format(n).replace(/\s/g, "");

// Fades the end of the second line only when the title is longer than two lines.
const FADE = "linear-gradient(to bottom, #000 50%, transparent 50%), linear-gradient(to right, #000 62%, transparent 100%)";
const TITLE_FADE = { maskImage: FADE, WebkitMaskImage: FADE };

function ProductTitle({ children, className = "h-[2.6em] font-display text-[17px] font-bold leading-[1.3] text-[#0B2136] lg:text-[18px]" }) {
  const ref = useRef(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children]);

  return (
    <h3
      ref={ref}
      title={typeof children === "string" ? children : undefined}
      style={overflowing ? TITLE_FADE : undefined}
      className={`overflow-hidden ${className}`}
    >
      {children}
    </h3>
  );
}

/**
 * Homepage teaser card: the product photo "pops out" above the card, and the
 * card shows brand, title, grades, price and a low-stock badge. The whole card
 * links to the product page. Sits on a white background so mix-blend-multiply
 * hides the photo's own light backdrop.
 */
export const PopoutProductCard = React.memo(function PopoutProductCard({ product, tag, priority = false }) {
  const href = productPath(product);
  const name = withBrand(product.brand, product.model);
  const hasDiscount = product.mrp > product.startingPrice && product.startingPrice > 0;
  const discountPercent = hasDiscount ? Math.round(((product.mrp - product.startingPrice) / product.mrp) * 100) : 0;
  const conditions = product.availableConditions || [];
  const lowStock = product.totalStock > 0 && product.totalStock <= LOW_STOCK_LIMIT;

  return (
    <Link
      href={href}
      aria-label={`Pre-owned ${name}${product.startingPrice > 0 ? `, from ${inr(product.startingPrice)}` : ""}`}
      className="group relative block h-[390px] rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-g500 focus-visible:ring-offset-4"
    >
      {/* Card body */}
      <span className="absolute inset-x-0 bottom-[14px] top-[112px] overflow-hidden rounded-[22px] border border-gray-200/80 bg-white shadow-[0_12px_32px_rgba(17,24,39,0.10)] transition-shadow duration-300 group-hover:shadow-[0_18px_44px_rgba(17,24,39,0.14)]">
        <span
          aria-hidden="true"
          className="absolute inset-x-4 top-5 h-44 rounded-full bg-[radial-gradient(closest-side,rgba(29,63,168,0.07),rgba(29,63,168,0))]"
        />
        <span className="absolute inset-x-0 bottom-0 flex flex-col gap-2 px-5 pb-5">
          <span className="font-display text-[12px] font-semibold uppercase tracking-[0.1em] text-g600">
            {product.brand}
            <span className="text-gray-400"> · </span>Refurbished
          </span>

          <ProductTitle>{product.model}</ProductTitle>

          <span className="flex min-h-6 items-center justify-between gap-2">
            {conditions.length > 0 ? (
              <span className="text-[13px] font-medium text-gray-500">Grade {conditions.join(" · ")}</span>
            ) : (
              <span />
            )}
            {lowStock && (
              <span className="whitespace-nowrap rounded-full border-[1.5px] border-[#F2CFC6] bg-white px-2.5 py-0.5 text-[12px] font-bold text-[#B23C17]">
                Only {product.totalStock} left
              </span>
            )}
          </span>

          {product.startingPrice > 0 ? (
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[26px] font-extrabold leading-tight text-[#111827]">
                {inr(product.startingPrice)}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-[14px] text-gray-500 line-through">{inr(product.mrp)}</span>
                  <span className="text-[14px] font-bold text-[#1B7A2E]">{discountPercent}% off</span>
                </>
              )}
            </span>
          ) : (
            <span className="mt-1 font-display text-[18px] font-bold text-[#111827]">Price on request</span>
          )}
          <span className="text-[12px] text-gray-500">{PRICE_NOTE}</span>
        </span>
      </span>

      {/* Photo, overlapping the top of the card */}
      <span className="absolute inset-x-0 top-0 flex h-[184px] items-end justify-center">
        {/* No transform or filter on this wrapper: either would isolate the photo
            and stop mix-blend-multiply from hiding its white background. */}
        <span className="relative block h-[176px] w-[82%]">
          <SmartImage
            src={product.image}
            alt={`Pre-owned ${name}`}
            fill
            sizes="(min-width: 1024px) 260px, 70vw"
            priority={priority}
            className="object-contain object-bottom mix-blend-multiply transition-transform duration-500 ease-out group-hover:-translate-y-1"
          />
        </span>
      </span>

      {tag && (
        <span className="absolute left-3.5 top-[124px] z-10 rounded-full bg-g050 px-2.5 py-0.5 text-[12px] font-semibold text-g600">
          {tag}
        </span>
      )}
    </Link>
  );
});

/**
 * Phone-size version of the card: three fit across a phone screen. Shows
 * brand, two-line title, grades and price; the "per unit" note is shown once
 * under the row instead of on every card.
 */
export const CompactProductCard = React.memo(function CompactProductCard({ product }) {
  const href = productPath(product);
  const name = withBrand(product.brand, product.model);
  const hasDiscount = product.mrp > product.startingPrice && product.startingPrice > 0;
  const discountPercent = hasDiscount ? Math.round(((product.mrp - product.startingPrice) / product.mrp) * 100) : 0;
  const conditions = product.availableConditions || [];

  return (
    <Link
      href={href}
      aria-label={`Pre-owned ${name}${product.startingPrice > 0 ? `, from ${inr(product.startingPrice)}` : ""}`}
      className="relative block h-[196px] rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-g500 focus-visible:ring-offset-2"
    >
      <span className="absolute inset-x-0 bottom-[2px] top-[46px] rounded-[14px] border border-gray-200/80 bg-white shadow-[0_6px_16px_rgba(17,24,39,0.07)]">
        <span className="absolute inset-x-0 bottom-0 flex flex-col gap-[3px] px-[9px] pb-[9px]">
          <span className="truncate font-display text-[9.5px] font-bold uppercase tracking-[0.08em] text-g600">{product.brand}</span>
          <ProductTitle className="h-[2.5em] font-display text-[12px] font-bold leading-[1.25] text-[#0B2136]">{product.model}</ProductTitle>
          <span className="truncate text-[10px] font-medium text-gray-500">
            {conditions.length > 0 ? `Grade ${conditions.join(" · ")}` : "\u00a0"}
          </span>
          {product.startingPrice > 0 ? (
            <span className="mt-px flex flex-wrap items-baseline gap-x-1">
              <span className="font-display text-[15px] font-extrabold leading-tight text-[#111827]">{inr(product.startingPrice)}</span>
              {hasDiscount && <span className="text-[10px] font-bold text-[#1B7A2E]">{discountPercent}% off</span>}
            </span>
          ) : (
            <span className="font-display text-[12px] font-bold text-[#111827]">Price on request</span>
          )}
        </span>
      </span>
      <span className="absolute inset-x-0 top-0 flex h-[72px] items-end justify-center">
        <span className="relative block h-[72px] w-[86%]">
          <SmartImage
            src={product.image}
            alt={`Pre-owned ${name}`}
            fill
            sizes="34vw"
            className="object-contain object-bottom mix-blend-multiply"
          />
        </span>
      </span>
    </Link>
  );
});

// Loading placeholders in the same boxes as the cards (shimmer, not pulse).
export function CompactProductCardSkeleton() {
  return (
    <div className="relative h-[196px]" aria-hidden="true">
      <div className="absolute inset-x-0 bottom-[2px] top-[46px] rounded-[14px] border border-gray-100 bg-white" />
      <span className="gr-sk absolute inset-x-[16%] top-1 h-[66px] rounded-xl" />
      <div className="absolute inset-x-[9px] bottom-[11px] flex flex-col gap-1.5">
        <span className="gr-sk block h-2 w-1/2" />
        <span className="gr-sk block h-[11px] w-[95%]" />
        <span className="gr-sk block h-[11px] w-[70%]" />
        <span className="gr-sk mt-0.5 block h-3.5 w-[55%]" />
      </div>
    </div>
  );
}

export function PopoutProductCardSkeleton() {
  return (
    <div className="relative h-[390px]" aria-hidden="true">
      <div className="absolute inset-x-0 bottom-[14px] top-[112px] rounded-[22px] border border-gray-100 bg-white" />
      <span className="gr-sk absolute inset-x-[20%] top-6 h-[150px] rounded-2xl" />
      <div className="absolute inset-x-[22px] bottom-[34px] flex flex-col gap-2.5">
        <span className="gr-sk block h-[11px] w-28" />
        <span className="gr-sk block h-[18px] w-[90%]" />
        <span className="gr-sk block h-[18px] w-[60%]" />
        <span className="gr-sk block h-3 w-20" />
        <span className="gr-sk mt-1 block h-[26px] w-[120px]" />
      </div>
    </div>
  );
}

/**
 * A row of product cards. Phones: three compact cards in one row, with the
 * price note once underneath. Tablet: two pop-out cards per row. Desktop: four.
 * items: [{ product, tag? }]
 */
const PHONE_COUNT = 3;

export function PopoutProductRow({ items = [], isLoading = false, label }) {
  if (!isLoading && items.length === 0) return null;
  const phoneItems = items.slice(0, PHONE_COUNT);
  return (
    <div>
      {label && <p className="mb-1.5 font-display text-[13px] font-semibold text-gray-700 sm:mb-1 sm:text-[15px]">{label}</p>}

      {/* Phones */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        {isLoading
          ? Array.from({ length: PHONE_COUNT }, (_, i) => <CompactProductCardSkeleton key={i} />)
          : phoneItems.map(({ product }, i) => <CompactProductCard key={product.id ?? i} product={product} />)}
      </div>
      {!isLoading && <p className="mt-1.5 text-[10.5px] text-gray-500 sm:hidden">{ROW_PRICE_NOTE}</p>}

      {/* Tablet and desktop */}
      <div className="hidden gap-5 sm:grid sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => <PopoutProductCardSkeleton key={i} />)
          : items.map(({ product, tag }, i) => <PopoutProductCard key={product.id ?? i} product={product} tag={tag} />)}
      </div>
    </div>
  );
}
