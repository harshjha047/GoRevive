"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SmartImage from "@/components/utils/UI/SmartImage";
import { productPath } from "@/lib/slug";
import { withBrand } from "@/lib/site";

// Prices from /api/products are per unit before GST (the product page shows
// "/ unit + GST"). Change this one line if pricing moves to tax-inclusive.
export const PRICE_NOTE = "Per unit · excl. GST";

// Same threshold as the existing product cards.
const LOW_STOCK_LIMIT = 5;

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr = (n) => currency.format(n).replace(/\s/g, "");

// Fades the end of the second line only when the title is longer than two lines.
const FADE = "linear-gradient(to bottom, #000 50%, transparent 50%), linear-gradient(to right, #000 62%, transparent 100%)";
const TITLE_FADE = { maskImage: FADE, WebkitMaskImage: FADE };

function ProductTitle({ children }) {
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
      className="h-[2.6em] overflow-hidden font-display text-[17px] font-bold leading-[1.3] text-[#0B2136] lg:text-[18px]"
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

export function PopoutProductCardSkeleton() {
  return (
    <div className="relative h-[390px] animate-pulse" aria-hidden="true">
      <div className="absolute inset-x-[9%] top-0 h-[176px] rounded-2xl bg-gray-100" />
      <div className="absolute inset-x-0 bottom-[14px] top-[112px] rounded-[22px] border border-gray-100 bg-white" />
    </div>
  );
}

/**
 * A row of pop-out cards: a swipeable strip on phones, four columns on desktop.
 * items: [{ product, tag? }]
 */
export function PopoutProductRow({ items = [], isLoading = false, label }) {
  if (!isLoading && items.length === 0) return null;
  return (
    <div>
      {label && <p className="mb-1 font-display text-[15px] font-semibold text-gray-700">{label}</p>}
      <div className="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 scrollbar-hide sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 lg:gap-6">
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="w-[78%] shrink-0 snap-start sm:w-auto">
                <PopoutProductCardSkeleton />
              </div>
            ))
          : items.map(({ product, tag }, i) => (
              <div key={product.id ?? i} className="w-[78%] shrink-0 snap-start sm:w-auto">
                <PopoutProductCard product={product} tag={tag} />
              </div>
            ))}
      </div>
    </div>
  );
}
