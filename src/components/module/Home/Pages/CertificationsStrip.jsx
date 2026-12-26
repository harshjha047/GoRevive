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

const Shield = ({ size = 18 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

/**
 * Slim trust strip. Phones: a small card with all seven logos in one line
 * (names on hover / for screen readers). Tablet and up: logos with names in
 * one row.
 */
export default function CertificationsStrip() {
  return (
    <section aria-labelledby="certs-heading" className="mt-6 sm:mt-12">
      {/* Phones */}
      <div className="mx-3 rounded-2xl border border-[#EDF0EC] px-3 py-3.5 sm:hidden">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="certs-heading" className="flex items-center gap-1.5 font-display text-[12.5px] font-semibold text-g600">
            <Shield size={15} />
            Certified &amp; authorised
          </h2>
          <Link href="/about#certifications" className="text-[12px] font-semibold text-g600">
            See all →
          </Link>
        </div>
        <ul className="flex justify-between">
          {CERTS.map((c) => (
            <li key={c.short} title={c.full} className="flex">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.src} alt={c.full} width={38} height={38} loading="lazy" decoding="async" className="h-[38px] w-[38px] object-contain" />
            </li>
          ))}
        </ul>
      </div>

      {/* Tablet and desktop */}
      <div className="hidden border-y border-[#EDF0EC] bg-[#F7F8F6] sm:block">
        <div className="mx-auto flex max-w-[1440px] items-center gap-6 px-6 py-4 lg:gap-8 lg:px-16">
          <p className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-[14px] font-semibold text-g600">
            <Shield />
            Certified &amp; authorised
          </p>
          <span aria-hidden="true" className="h-7 w-px shrink-0 bg-[#DDE2DC]" />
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
      </div>
    </section>
  );
}
