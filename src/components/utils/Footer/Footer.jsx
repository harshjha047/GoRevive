import React from 'react';
import Link from 'next/link';
import { ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { CookieSettings } from './CookieSettings';
import { Icon } from '../UI/Icons/Icon';
import SmartImage from '../UI/SmartImage';
import { getProductBundles } from '@/lib/server/inventory';
import { imageUrl } from '@/lib/site';

// Top categories by stock, linked from every page (internal links help
// search engines find and rank the category listings).
async function topCategories(limit = 6) {
  try {
    const bundles = await getProductBundles();
    const counts = new Map();
    for (const b of bundles) if (b.category) counts.set(b.category, (counts.get(b.category) || 0) + b.totalStock);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name]) => name);
  } catch {
    return [];
  }
}

const COMPANY = [
  { href: '/about', label: 'About Us', aria: 'About Us: GoRevive company and team' },
  { href: '/products', label: 'Our Products' },
  { href: '/grading', label: 'Grading Parameters' },
  { href: '/support', label: 'Support' },
  { href: '/careers', label: 'Careers' },
];

const LEGAL = [
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/shipping-policy', label: 'Shipping Policy' },
  { href: '/return-policy', label: 'Return Policy' },
  { href: '/cancellation-refund', label: 'Cancellation & Refund Policy' },
  { href: '/warranty-policy', label: 'Warranty Policy' },
  { href: '/terms-and-conditions', label: 'Terms & Conditions' },
  { href: '/data-deletion', label: 'Data Deletion Request' },
  { href: '/disclaimer', label: 'Disclaimer' },
];

const SOCIAL = [
  { href: 'https://www.facebook.com/Goreviveofficial/', type: 'facebook', label: 'Facebook' },
  { href: 'https://www.instagram.com/gorevive_official/', type: 'instagram', label: 'Instagram' },
  { href: 'https://www.linkedin.com/company/gorevive-private-limited', type: 'linkedin', label: 'LinkedIn' },
];

const ADDRESS = ['Second Floor, D-161, Okhla Phase I,', 'Okhla Industrial Estate, New Delhi,', 'Delhi 110020'];
const PHONE = { href: 'tel:01142758155', label: '011 4275 8155' };
const EMAIL = { href: 'mailto:support@gorevive.in', label: 'support@gorevive.in' };

const linkClass = 'text-[15px] text-gray-800 hover:text-g600';
const headingClass = 'mb-1.5 text-[13px] font-semibold uppercase tracking-[0.08em] text-g600';

function Socials() {
  return (
    <div className="flex gap-2">
      {SOCIAL.map((s) => (
        <a key={s.type} href={s.href} target="_blank" rel="noopener noreferrer"
          className="flex h-[34px] items-center gap-1.5 rounded-full border border-[#D9DDD6] bg-white px-3.5 text-[13px] font-medium text-gray-700 hover:border-g500 hover:text-g600">
          <Icon type={s.type} className="h-4 w-4" />
          {s.label}
          <span className="sr-only"> (GoRevive, opens in a new tab)</span>
        </a>
      ))}
    </div>
  );
}

/** Phones: one collapsible section (native <details>, no script needed). */
function Fold({ title, children }) {
  return (
    <details className="group border-b border-[#E3E6E0]">
      <summary className="flex h-[50px] cursor-pointer list-none items-center justify-between text-[14px] font-semibold text-gray-900 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={18} aria-hidden="true" className="text-gray-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 pb-4">{children}</div>
    </details>
  );
}

export const Footer = async () => {
  const categories = await topCategories();
  const products = [
    ...categories.map((c) => ({ href: `/products?category=${encodeURIComponent(c)}`, label: `Pre-Owned ${c}` })),
  ];
  const year = new Date().getFullYear();
  const plain = (items) => items.map((l) => (
    <Link key={l.href + l.label} href={l.href} aria-label={l.aria} className="text-[14px] text-gray-700 hover:text-g600">{l.label}</Link>
  ));

  return (
    <footer className="border-t border-[#E6E8E3] bg-[#F7F8F6] text-gray-900">
      {/* Phones: short footer with collapsible sections */}
      <div className="px-4 pb-2 pt-6 sm:hidden">
        <SmartImage src={imageUrl('images/brand_logo.png')} alt="GoRevive" width={120} height={40} className="h-10 w-auto object-contain" />
        <p className="mb-4 mt-2.5 text-[13px] leading-relaxed text-gray-600">Your trusted partner for high-quality pre-owned IT assets.</p>
        <div className="mb-3 flex gap-2">
          <a href={PHONE.href} className="flex h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D9DDD6] bg-white text-[12.5px] font-semibold">
            <Phone size={16} className="text-g600" aria-hidden="true" />{PHONE.label}
          </a>
          <a href={EMAIL.href} className="flex h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D9DDD6] bg-white text-[12.5px] font-semibold">
            <Mail size={16} className="text-g600" aria-hidden="true" />Email us
          </a>
        </div>
        <div className="border-t border-[#E3E6E0]">
          <Fold title="Products">
            {plain(products)}
            <Link href="/products" className="text-[14px] font-semibold text-g600">View all products</Link>
          </Fold>
          <Fold title="Company">{plain(COMPANY)}</Fold>
          <Fold title="Legal">{plain(LEGAL)}</Fold>
          <Fold title="Visit us">
            <address className="text-[14px] not-italic leading-relaxed text-gray-700">{ADDRESS.join(' ')}</address>
            <a href={EMAIL.href} className="text-[14px] text-gray-700">{EMAIL.label}</a>
          </Fold>
        </div>
        <div className="mt-4"><Socials /></div>
      </div>

      {/* Tablet and desktop */}
      <div className="mx-auto hidden max-w-[1440px] px-6 pb-12 pt-12 sm:block lg:px-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-[1.5fr_1fr_1fr_1.1fr] lg:gap-14">
          <div className="col-span-2 flex flex-col gap-5 md:col-span-1">
            <SmartImage src={imageUrl('images/brand_logo.png')} alt="GoRevive" width={180} height={60} className="h-[60px] w-auto self-start object-contain" />
            <p className="max-w-[340px] text-[15px] leading-relaxed text-gray-600">Your trusted partner for high-quality pre-owned IT assets.</p>
            <div className="flex flex-col gap-3 text-[14px] text-gray-700">
              <div className="flex items-start gap-2.5">
                <MapPin size={18} className="mt-0.5 shrink-0 text-g500" aria-hidden="true" />
                <address className="not-italic leading-normal">{ADDRESS.map((l) => <span key={l} className="block">{l}</span>)}</address>
              </div>
              <a href={PHONE.href} className="flex items-center gap-2.5 hover:text-g600"><Phone size={18} className="shrink-0 text-g500" aria-hidden="true" />{PHONE.label}</a>
              <a href={EMAIL.href} className="flex items-center gap-2.5 hover:text-g600"><Mail size={18} className="shrink-0 text-g500" aria-hidden="true" />{EMAIL.label}</a>
            </div>
            <Socials />
          </div>
          <nav aria-label="Products" className="flex flex-col gap-3">
            <h2 className={headingClass}>Products</h2>
            {products.map((l) => <Link key={l.href} href={l.href} className={linkClass}>{l.label}</Link>)}
            <Link href="/products" className="flex items-center gap-1.5 text-[15px] font-semibold text-g600">View all products <span aria-hidden="true">→</span></Link>
          </nav>
          <nav aria-label="Company" className="flex flex-col gap-3">
            <h2 className={headingClass}>Company</h2>
            {COMPANY.map((l) => <Link key={l.href + l.label} href={l.href} aria-label={l.aria} className={linkClass}>{l.label}</Link>)}
          </nav>
          <nav aria-label="Legal" className="flex flex-col gap-3">
            <h2 className={headingClass}>Legal</h2>
            {LEGAL.map((l) => <Link key={l.href} href={l.href} className={linkClass}>{l.label}</Link>)}
          </nav>
        </div>
      </div>

      {/* Both: copyright line (cookie settings appears once, here) */}
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#E3E6E0] py-5 text-[12.5px] text-gray-500 sm:text-[13px]">
          <p>&copy; {year} GoRevive Private Limited. All rights reserved.</p>
          <CookieSettings className="text-gray-500 underline-offset-2 hover:text-g600 hover:underline" />
        </div>
      </div>
    </footer>
  );
};
