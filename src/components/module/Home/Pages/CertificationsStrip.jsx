import Link from "next/link";

// Logos already live in /public/images (also used on the About page).
const CERTS = [
  { short: "CPCB", full: "CPCB authorised e-waste recycler", src: "/images/cpcb-authorised-e-waste-recycler-logo.svg" },
  { short: "ISO 9001:2015", full: "ISO 9001:2015 certified", src: "/images/iso-9001-2015-certified-it-refurbisher-sm.webp" },
  { short: "NIST 800-88", full: "NIST 800-88 data erasure", src: "/images/nist-800-88-certified-data-erasure-sm.webp" },
  { short: "DPCC", full: "DPCC authorised e-waste handler", src: "/images/dpcc-authorised-e-waste-handler-sm.webp" },
  { short: "MSME", full: "MSME Udyam registered", src: "/images/msme-udyam-registered-enterprise.webp" },
  { short: "GST", full: "GST registered business", src: "/images/gst-registered-business-sm.webp" },
  { short: "Factory Licence", full: "MCD factory licence, Delhi", src: "/images/mcd-factory-licence-delhi-sm.webp" },
];

/** Slim trust strip: certification logos in one row (scrolls on phones). */
export default function CertificationsStrip() {
  return (
    <section aria-labelledby="certs-heading" className="border-y border-[#EDF0EC] bg-[#F7F8F6]">
      <div className="mx-auto flex max-w-[1440px] items-center gap-6 px-4 py-4 sm:px-6 lg:gap-8 lg:px-16">
        <h2
          id="certs-heading"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-[14px] font-semibold text-g600"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          <span className="hidden sm:inline">Certified &amp; authorised</span>
        </h2>
        <span aria-hidden="true" className="hidden h-7 w-px shrink-0 bg-[#DDE2DC] sm:block" />
        <ul className="flex flex-1 items-center gap-6 overflow-x-auto scrollbar-hide lg:justify-between lg:gap-5">
          {CERTS.map((c) => (
            <li key={c.short} title={c.full} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.src} alt={c.full} width={30} height={30} loading="lazy" decoding="async" className="h-[30px] w-[30px] object-contain" />
              <span className="text-[13px] font-medium text-gray-700">{c.short}</span>
            </li>
          ))}
        </ul>
        <Link href="/about#certifications" className="shrink-0 whitespace-nowrap text-[13px] font-semibold text-g600 hover:text-g500">
          See all →
        </Link>
      </div>
    </section>
  );
}
