import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Car,
  Check,
  ClipboardCheck,
  Eye,
  FileText,
  Globe,
  Handshake,
  IndianRupee,
  Lock,
  Mail,
  Map as MapIcon,
  MapPin,
  Monitor,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Truck,
  Wrench,
  Zap,
} from "lucide-react";
import { Icon } from "@/components/utils/UI/Icons/Icon";
import LiteYouTube from "@/components/module/Home/Components/LiteYouTube";
import { CONTACT } from "@/lib/site";
import {
  CAPABILITIES,
  CERTIFICATES,
  CERTIFIED_PROMISE,
  DEPARTMENTS,
  HERO_STATS,
  LEADERS,
  MAP_DIRECTIONS_URL,
  MAP_EMBED_URL,
  MISSION_VISION,
  PIPELINE_STEPS,
  PRIMARY_LICENSE,
  PROCESS_VIDEO_ID,
  SERVICES,
  WORKSPACE_IMAGES,
} from "./aboutData";

const ICONS = {
  clipboard: ClipboardCheck,
  eye: Eye,
  file: FileText,
  globe: Globe,
  handshake: Handshake,
  lock: Lock,
  map: MapIcon,
  monitor: Monitor,
  recycle: RefreshCw,
  rupee: IndianRupee,
  shield: ShieldCheck,
  swap: ArrowLeftRight,
  trend: TrendingUp,
  truck: Truck,
  wrench: Wrench,
  zap: Zap,
};

/* ---------- Small shared pieces ---------- */

function Eyebrow({ children, className = "", light = false }) {
  return (
    <p
      className={`font-display text-xs font-bold uppercase tracking-[0.16em] ${
        light ? "text-g300" : "text-g600"
      } ${className}`}
    >
      {children}
    </p>
  );
}

function SectionHeader({ eyebrow, title, desc, light = false }) {
  return (
    <header className="mx-auto mb-12 max-w-3xl text-center lg:mb-16">
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      <h2
        className={`mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl lg:text-[44px] ${
          light ? "text-white" : "text-[#0B2136]"
        }`}
      >
        {title}
      </h2>
      {desc && (
        <p className={`mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed ${light ? "text-g100/80" : "text-secondary"}`}>
          {desc}
        </p>
      )}
    </header>
  );
}

function IconTile({ name, tone = "light", className = "" }) {
  const Glyph = ICONS[name] || ShieldCheck;
  const tones = {
    light: "bg-white border border-gray-100 shadow-sm text-g600",
    tint: "bg-g050 text-g600",
    dark: "bg-g400/15 text-g300",
  };
  return (
    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tones[tone]} ${className}`}>
      <Glyph className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}

function CheckItem({ children, light = false }) {
  return (
    <li className={`flex items-start gap-3 text-[14px] leading-snug ${light ? "text-g100" : "text-gray-700"}`}>
      <Check className="mt-[2px] h-4 w-4 shrink-0 text-[#22C55E]" strokeWidth={2.5} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

const Accent = ({ children }) => (
  <em className="font-accent font-normal italic text-g600">{children}</em>
);

/* ---------- Sections ---------- */

function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-off-white px-4 pb-20 pt-20 sm:px-6 lg:px-8 lg:pb-24 lg:pt-28">
      <div className="mx-auto max-w-4xl text-center">
        <Eyebrow>About GoRevive</Eyebrow>
        <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-[#0B2136] sm:text-5xl lg:text-6xl">
          Reviving technology,
          <br />
          <Accent>sustaining</Accent> the future.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-secondary md:text-xl">
          Leading the charge in sustainable technology by giving IT assets a second life through reliable and accessible
          circular economy solutions.
        </p>
      </div>

      <dl className="mx-auto mt-14 grid max-w-5xl grid-cols-2 gap-y-8 rounded-3xl border border-gray-100 bg-white px-4 py-8 shadow-[0_12px_32px_rgba(10,31,20,0.06)] md:grid-cols-4 md:px-0">
        {HERO_STATS.map((stat, i) => (
          <div
            key={stat.label}
            className={`flex flex-col gap-1.5 px-4 text-center md:px-8 md:text-left ${i > 0 ? "md:border-l md:border-gray-100" : ""}`}
          >
            <dt className="order-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">{stat.label}</dt>
            <dd className="order-1 font-display text-3xl font-black text-primary lg:text-4xl">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function WhoWeAreSection() {
  return (
    <section id="who-we-are" className="bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto grid max-w-[1260px] items-center gap-14 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <div>
          <Eyebrow>Who we are</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-g900 md:text-4xl lg:text-[44px]">
            India’s trusted leader in <Accent>IT lifecycle</Accent> management.
          </h2>
          <p className="mt-6 text-[17px] leading-relaxed text-secondary">
            GoRevive, a premium brand under the umbrella of Connect Residuary Private Limited, has emerged as a trusted
            leader in the pre-owned IT asset space. With a sharp focus on performance, sustainability, and value, we
            specialize in delivering enterprise-grade, certified pre-owned IT infrastructure exclusively tailored for the
            B2B segment.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:gap-6">
          {SERVICES.map((item) => (
            <article
              key={item.title}
              className="flex flex-col rounded-2xl border border-gray-100 bg-white p-6 shadow-[0_4px_24px_rgba(10,31,20,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_48px_rgba(10,31,20,0.08)] lg:p-8"
            >
              <IconTile name={item.icon} tone="tint" />
              <h3 className="mt-5 font-display text-[19px] font-bold tracking-tight text-primary">{item.title}</h3>
              <p className="mt-2 text-[14px] leading-snug text-gray-600">{item.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function MissionVisionSection() {
  return (
    <section className="bg-off-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto grid max-w-[1260px] gap-6 md:grid-cols-2">
        {MISSION_VISION.map((item) => (
          <article key={item.title} className="flex gap-6 rounded-3xl border border-gray-100 bg-white p-8 lg:p-10">
            <IconTile name={item.icon} tone="tint" />
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0B2136]">{item.title}</h2>
              <p className="mt-3 leading-relaxed text-gray-600">{item.desc}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CapabilitiesSection() {
  return (
    <section id="what-we-do" className="relative overflow-hidden bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="relative z-10 mx-auto max-w-[1260px]">
        <SectionHeader
          eyebrow="What we do"
          title={
            <>
              Secure, <Accent>certified</Accent> &amp; sustainable IT asset disposal
            </>
          }
          desc="Turning unmanaged IT equipment into opportunity — with the industry’s best asset value, uncompromising data security, full traceability, and environmentally certified recycling technology."
        />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-transparent bg-off-white p-8 transition-all duration-300 hover:border-g600/20 hover:shadow-lg"
            >
              <IconTile name={item.icon} />
              <h3 className="mt-6 font-display text-xl font-bold text-[#0B2136]">{item.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-gray-600">{item.desc}</p>
            </article>
          ))}
        </div>

        {/* E-waste pile behind the cards, faded into the page (same treatment as the homepage). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-0 z-[-1] h-full w-full bg-[url('/images/pre-owned-it-assets-background.webp')] bg-cover bg-bottom"
        >
          <div className="absolute bottom-0 h-[300px] w-full bg-gradient-to-t from-white to-transparent" />
        </div>
      </div>
    </section>
  );
}

function PipelineSection() {
  return (
    <section id="buyback-pipeline" className="border-y border-gray-100 bg-off-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-[1400px]">
        <SectionHeader
          eyebrow="IT asset disposition"
          title="The corporate buyback pipeline"
          desc="A seamless, secure, and transparent journey designed specifically to handle enterprise-scale hardware retirement."
        />
        <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
          {PIPELINE_STEPS.map((step, i) => (
            <li key={step.title} className="group relative h-full">
              <article className="flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl lg:p-7">
                <div className="mb-6 flex items-start justify-between">
                  <span className="font-display text-3xl font-black text-gray-300 transition-colors group-hover:text-g600">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <IconTile name={step.icon} tone="tint" />
                </div>
                <h3 className="font-display text-[17px] font-bold leading-tight text-[#0B2136]">{step.title}</h3>
                <p className="mt-3 flex-grow text-[14px] leading-relaxed text-gray-600">{step.desc}</p>
              </article>
              {i < PIPELINE_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-4 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center text-gray-300 lg:flex"
                >
                  <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ProcessVideoSection() {
  return (
    <section id="process-in-action" className="bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-5xl">
        <SectionHeader
          eyebrow="Inside our facility"
          title="See our process in action"
          desc="Go behind the scenes at our state-of-the-art facility to see how we bring devices back to life."
        />
        <div className="relative aspect-video overflow-hidden rounded-3xl bg-gray-900 shadow-[0_20px_50px_rgba(0,0,0,0.12)]">
          <LiteYouTube id={PROCESS_VIDEO_ID} title="GoRevive Refurbishment Process Video" />
        </div>
      </div>
    </section>
  );
}

function SustainabilitySection() {
  return (
    <section id="environmental-impact" className="bg-off-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-[1200px]">
        <SectionHeader
          eyebrow="Sustainability"
          title="Powering a sustainable future"
          desc="By choosing GoRevive, businesses actively reduce their corporate carbon footprint and drive the circular economy."
        />
        <div className="flex flex-col overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.06)] lg:flex-row">
          <div className="flex flex-col justify-center p-8 lg:w-3/5 lg:p-12">
            <h3 className="mb-10 font-display text-xl font-bold text-[#0B2136]">Carbon footprint comparison</h3>
            <div className="space-y-10">
              <div>
                <div className="mb-3 flex items-end justify-between gap-4">
                  <span className="font-semibold text-gray-600">Manufacturing a new laptop</span>
                  <span className="text-xl font-black text-gray-500">~400 kg CO₂e</span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-gray-100">
                  <div className="h-full w-full rounded-full bg-gray-300" />
                </div>
              </div>
              <div>
                <span className="inline-block rounded-md bg-g600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  The GoRevive choice
                </span>
                <div className="mb-3 mt-3 flex items-end justify-between gap-4">
                  <span className="font-semibold text-g600">Refurbishing a laptop</span>
                  <span className="text-2xl font-black text-g600">~50 kg CO₂e</span>
                </div>
                <div className="h-5 w-full overflow-hidden rounded-full bg-gray-100">
                  <div className="h-full w-[12.5%] rounded-full bg-[#22C55E]" />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center bg-g800 p-8 text-white lg:w-2/5 lg:p-12">
            <p className="font-display text-5xl font-black tracking-tight text-[#22C55E] lg:text-6xl">~350 kg</p>
            <p className="mb-8 mt-2 text-lg font-medium text-g100/80">CO₂e saved per device</p>
            <div className="mb-8 h-px w-full bg-white/10" />
            <p className="mb-5 text-[11px] font-bold uppercase tracking-[0.15em] text-g100/60">Roughly equivalent to</p>
            <ul className="space-y-4">
              <li className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-g600/40">
                  <Car className="h-5 w-5 text-[#22C55E]" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-g100/90">
                  Driving a car for <strong className="text-base text-white">1,000 km</strong>
                </span>
              </li>
              <li className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-g600/40">
                  <Smartphone className="h-5 w-5 text-[#22C55E]" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-g100/90">
                  Charging <strong className="text-base text-white">37,500</strong> phones
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function CertificationsSection() {
  return (
    <section id="certifications" className="bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-[1260px]">
        <SectionHeader
          eyebrow="Why GoRevive"
          title={
            <>
              The <Accent>trusted</Accent> standard for enterprise IT lifecycle management
            </>
          }
          desc="Every engagement is audit-ready, data-secure, and ESG-compliant from day one — backed by industry-leading certifications."
        />

        <article className="mb-6 flex flex-col items-start gap-6 rounded-3xl bg-g800 p-6 text-white lg:flex-row lg:items-center lg:gap-10 lg:p-8">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-3 lg:h-24 lg:w-24">
            <img
              src={PRIMARY_LICENSE.imgSrc}
              alt={`${PRIMARY_LICENSE.title} – ${PRIMARY_LICENSE.subtitle}`}
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex-1">
            <h3 className="font-display text-2xl font-extrabold lg:text-[26px]">{PRIMARY_LICENSE.title}</h3>
            <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-g100/80">{PRIMARY_LICENSE.desc}</p>
          </div>
          <ul className="w-full shrink-0 space-y-3 rounded-2xl bg-white/5 p-5 lg:w-[320px]">
            {PRIMARY_LICENSE.bullets.map((b) => (
              <CheckItem key={b} light>
                {b}
              </CheckItem>
            ))}
          </ul>
        </article>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CERTIFICATES.map((cert) => (
            <article
              key={cert.title}
              className="rounded-2xl border border-gray-100 bg-off-white p-6 transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-lg"
            >
              <div className="mb-5 flex items-center gap-4">
                <div className="flex h-[60px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-100 bg-white p-2 shadow-sm">
                  <img
                    src={cert.imgSrc}
                    alt={`${cert.title} – ${cert.subtitle}`}
                    width={60}
                    height={60}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-display text-[18px] font-bold leading-tight text-[#0B2136]">{cert.title}</h3>
                  <p className="mt-1 text-[13px] font-medium text-b500">{cert.subtitle}</p>
                </div>
              </div>
              <div className="mb-5 h-px w-full bg-gray-200" aria-hidden="true" />
              <ul className="space-y-3">
                {cert.bullets.map((b) => (
                  <CheckItem key={b}>{b}</CheckItem>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function LeadershipSection() {
  return (
    <section id="leadership" className="border-y border-gray-100 bg-off-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-5xl">
        <SectionHeader eyebrow="Our people" title="Meet our leadership" />
        <div className="grid gap-8 md:grid-cols-3">
          {LEADERS.map((person) => (
            <article
              key={person.name}
              className="group flex flex-col items-center rounded-3xl border border-gray-100 bg-white p-8 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="relative mb-6">
                <img
                  src={person.image}
                  alt={`${person.name}, ${person.title} at GoRevive`}
                  width={160}
                  height={160}
                  loading="lazy"
                  decoding="async"
                  className="h-40 w-40 rounded-full border-4 border-off-white object-cover shadow-md"
                />
                <a
                  href={person.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${person.name} on LinkedIn`}
                  className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full bg-g600 text-white shadow-lg transition-colors hover:bg-g700"
                >
                  <Icon type="linkedin" className="h-4 w-4" />
                </a>
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B2136]">{person.name}</h3>
              <p className="mt-1 font-medium text-g600">{person.title}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function StructureSection() {
  return (
    <section id="our-structure" className="bg-g800 px-4 py-20 text-white sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <header className="mx-auto mb-12 max-w-3xl text-center lg:mb-16">
          <Eyebrow light>Our structure</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl lg:text-[44px]">
            One team, three specialist departments
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-g100/80">
            Our 40-member team is the backbone of our{" "}
            <span className="font-semibold text-g300">₹40 Cr annual revenue</span>. We are organized into specialized
            departments to ensure excellence at every stage.
          </p>
        </header>
        <div className="grid gap-6 md:grid-cols-3">
          {DEPARTMENTS.map((d) => (
            <article key={d.title} className="rounded-2xl border border-white/10 bg-white/5 p-8">
              <IconTile name={d.icon} tone="dark" />
              <h3 className="mt-5 font-display text-xl font-bold">{d.title}</h3>
              <p className="mt-3 leading-relaxed text-g100/75">{d.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function WorkspaceSection() {
  return (
    <section id="workspace" className="bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionHeader eyebrow="Our workspace" title="Where innovation and sustainability meet" />
        <div className="grid h-auto grid-cols-1 gap-4 md:h-[560px] md:grid-cols-3 md:grid-rows-2 lg:gap-5">
          {WORKSPACE_IMAGES.map((img, i) => (
            <div key={img.src} className={`group overflow-hidden rounded-3xl ${i === 0 ? "md:col-span-2 md:row-span-2" : ""}`}>
              {/* Plain <img> so external hosts don't need next/image config. */}
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                decoding="async"
                className="h-full min-h-[240px] w-full object-cover transition-transform duration-700 ease-in-out group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BuyCertifiedSection() {
  return (
    <section className="bg-off-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto flex max-w-[1260px] flex-col items-center gap-10 rounded-[28px] border border-gray-100 bg-white p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] md:p-12 lg:flex-row lg:gap-16">
        <div className="flex-1 text-center lg:text-left">
          <h2 className="font-display text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] text-[#0B2136]">
            Buy certified devices
          </h2>
          <p className="mx-auto mt-5 max-w-[500px] text-[16px] leading-[1.7] text-gray-700 lg:mx-0">
            Save 50–70% vs new without compromising on performance. Every device is graded, tested, and backed by pan-India
            delivery through our logistics partners.
          </p>
          <Link
            href="/products"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#0B2136] px-7 py-3.5 font-semibold text-white transition-colors hover:bg-g700"
          >
            Shop certified devices
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="w-full shrink-0 rounded-2xl border border-gray-100 bg-off-white p-6 lg:w-[460px] lg:p-8">
          <h3 className="mb-6 text-[12px] font-bold uppercase tracking-wider text-gray-500">The GoRevive certified promise</h3>
          <ul className="space-y-5">
            {CERTIFIED_PROMISE.map((item) => (
              <li key={item.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22C55E]/10">
                  <Check className="h-4 w-4 text-[#22C55E]" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[14px] font-bold leading-tight text-[#0B2136]">{item.title}</p>
                  <p className="mt-1 text-[13px] leading-snug text-gray-600">{item.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function HeadquartersSection() {
  const tel = CONTACT.phone.replace(/[^+\d]/g, "");
  return (
    <section id="headquarters" className="bg-off-white px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
      <div className="mx-auto grid max-w-[1260px] gap-6 lg:grid-cols-[420px_1fr]">
        <div className="flex flex-col rounded-3xl border border-gray-100 bg-white p-8 lg:p-10">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-g050 text-g600">
            <MapPin className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <h2 className="mt-5 font-display text-2xl font-bold text-[#0B2136] lg:text-[28px]">Visit our headquarters</h2>
          <address className="mt-4 not-italic leading-relaxed text-gray-700">
            Second Floor, D-161,
            <br />
            Okhla Phase I, Okhla Industrial Estate,
            <br />
            New Delhi, Delhi 110020
          </address>
          <div className="mt-5 space-y-3 text-[15px] font-medium">
            <a href={`tel:${tel}`} className="flex items-center gap-3 text-gray-700 hover:text-g600">
              <Phone className="h-4 w-4 text-g600" aria-hidden="true" />
              011 4275 8155
            </a>
            <a href={`mailto:${CONTACT.email}`} className="flex items-center gap-3 text-gray-700 hover:text-g600">
              <Mail className="h-4 w-4 text-g600" aria-hidden="true" />
              {CONTACT.email}
            </a>
          </div>
          <a
            href={MAP_DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 self-start rounded-full border border-g100 bg-white px-6 py-3 font-semibold text-g600 transition-colors hover:bg-g050 lg:mt-auto"
          >
            Get directions
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        <div className="min-h-[360px] overflow-hidden rounded-3xl border border-gray-100 bg-white">
          <iframe
            title="GoRevive headquarters on Google Maps"
            src={MAP_EMBED_URL}
            className="h-full min-h-[360px] w-full border-0"
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="bg-white text-primary">
      <HeroSection />
      <WhoWeAreSection />
      <MissionVisionSection />
      <CapabilitiesSection />
      <PipelineSection />
      <ProcessVideoSection />
      <SustainabilitySection />
      <CertificationsSection />
      <LeadershipSection />
      <StructureSection />
      <WorkspaceSection />
      <BuyCertifiedSection />
      <HeadquartersSection />
    </div>
  );
}
