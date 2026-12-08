"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Two-tone icons: dark outline with one light-green accent shape.
const A = "#A5D6A7";
const ICONS = {
  offers: (
    <>
      <circle cx="7.5" cy="7.5" r="3" fill={A} stroke="none" />
      <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
      <circle cx="7.5" cy="7.5" r="1.5" />
    </>
  ),
  categories: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1.5" fill={A} />
      <rect x="14" y="4" width="6" height="6" rx="1.5" />
      <rect x="4" y="14" width="6" height="6" rx="1.5" />
      <rect x="14" y="14" width="6" height="6" rx="1.5" fill={A} />
    </>
  ),
  brands: <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" fill={A} />,
  suggested: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1.5" />
      <rect x="6" y="11" width="12" height="3" rx="0.5" fill={A} stroke="none" />
      <path d="M2 19h20" />
    </>
  ),
  disposal: (
    <>
      <path d="M12 11l9-4v10l-9 4z" fill={A} stroke="none" />
      <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
      <path d="M3 7l9 4 9-4" />
      <path d="M12 11v10" />
    </>
  ),
  about: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-4 3-7 8-7 0 5-3 7-8 7z" fill={A} />
      <path d="M12 15c0-3-2-5-6-5 0 3 2 5 6 5z" />
    </>
  ),
  lifecycle: (
    <>
      <circle cx="12" cy="12" r="4" fill={A} stroke="none" />
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 4v5h-5" />
    </>
  ),
  buyback: (
    <>
      <circle cx="12" cy="12" r="3" fill={A} stroke="none" />
      <path d="M4 8h15l-3-3" />
      <path d="M20 16H5l3 3" />
    </>
  ),
  environment: (
    <>
      <path d="M3 12h18a9 9 0 0 1-18 0z" fill={A} stroke="none" />
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c3 3 3 15 0 18c-3-3-3-15 0-18" />
    </>
  ),
  process: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5l5 3.5-5 3.5z" fill={A} />
    </>
  ),
};

// The first four scroll within this page; the rest moved to the About page.
const TABS = [
  { id: "offers", label: "Offers", href: "#offers", icon: "offers" },
  { id: "categories", label: "Categories", href: "#categories", icon: "categories" },
  { id: "brands", label: "Brands", href: "#brands", icon: "brands" },
  { id: "suggested", label: "Suggested for you", href: "#suggested", icon: "suggested" },
  { label: "Asset Disposition", href: "/about#what-we-do", icon: "disposal" },
  { label: "About GoRevive", href: "/about#who-we-are", icon: "about" },
  { label: "Lifecycle Management", href: "/about#certifications", icon: "lifecycle" },
  { label: "Buyback Pipeline", href: "/about#buyback-pipeline", icon: "buyback" },
  { label: "Environmental Impact", href: "/about#environmental-impact", icon: "environment" },
  { label: "Process in Action", href: "/about#process-in-action", icon: "process" },
];

const ON_PAGE = TABS.filter((t) => t.id).map((t) => t.id);

export default function SectionTabs() {
  const [active, setActive] = useState("offers");

  // Highlight the tab for whichever on-page section is in view.
  useEffect(() => {
    const sections = ON_PAGE.map((id) => document.getElementById(id)).filter(Boolean);
    if (!sections.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -60% 0px" }
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const scrollTo = (e, id) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
    setActive(id);
  };

  return (
    <nav aria-label="Page sections" className="border-b border-gray-100 bg-white">
      <ul className="mx-auto flex max-w-[1440px] snap-x gap-1 overflow-x-auto px-4 pt-3 scrollbar-hide sm:px-6 lg:justify-between lg:px-16">
        {TABS.map((tab) => {
          const isActive = tab.id && tab.id === active;
          const content = (
            <>
              <span
                className={`flex h-12 w-[52px] items-center justify-center rounded-[14px] transition-colors ${
                  isActive ? "bg-gradient-to-b from-[#EEF3FD] to-[#D9E4FB]" : "group-hover:bg-gray-50"
                }`}
              >
                <svg
                  aria-hidden="true"
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#1F2937"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {ICONS[tab.icon]}
                </svg>
              </span>
              <span className={`max-w-[116px] truncate text-[14px] leading-5 lg:text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>
                {tab.label}
              </span>
              <span aria-hidden="true" className={`mt-0.5 h-1 w-[72px] rounded-t ${isActive ? "bg-b500" : "bg-transparent"}`} />
            </>
          );
          const className =
            "group flex w-[104px] shrink-0 snap-start flex-col items-center gap-1.5 text-[#111827] outline-none focus-visible:ring-2 focus-visible:ring-g500 lg:w-[116px]";
          return (
            <li key={tab.label}>
              {tab.id ? (
                <a
                  href={tab.href}
                  title={tab.label}
                  aria-current={isActive ? "true" : undefined}
                  onClick={(e) => scrollTo(e, tab.id)}
                  className={className}
                >
                  {content}
                </a>
              ) : (
                <Link href={tab.href} title={tab.label} className={className}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
