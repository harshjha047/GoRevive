import Link from "next/link";

/** Homepage section title with an optional "View all →" style link on the right. */
export default function SectionHeader({ id, title, href, linkLabel = "View all", sub, className = "" }) {
  return (
    <div className={`flex items-end justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-sm font-bold text-[#111827] sm:text-2xl lg:text-[26px]">
          {title}
        </h2>
        {sub && <p className="mt-1 hidden text-sm text-gray-500 sm:block">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-g600 hover:text-g500 sm:text-[15px]">
          {linkLabel} <span aria-hidden="true">→</span>
        </Link>
      )}
    </div>
  );
}
