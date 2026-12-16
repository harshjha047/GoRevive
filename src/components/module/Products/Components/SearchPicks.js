import Link from 'next/link';
import SmartImage from '@/components/utils/UI/SmartImage';
import { productPath } from '@/lib/slug';
import { gradeLabel } from './ListingCard';

const currency = new Intl.NumberFormat('en-IN', {
    currency: 'INR', style: 'currency', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export function SearchPicks({ picks, intent }) {
    if (!picks.length) return null;
    const columns = picks.length === 3 ? 'xl:grid-cols-3' : picks.length === 2 ? 'lg:grid-cols-2' : '';
    return (
        <section aria-label="Top picks" className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
                <h2 className="font-semibold text-base text-gray-950">Top picks for {intent.name.toLowerCase()}</h2>
                <span className="text-xs text-gray-600">Based on specs, condition and price · per unit, excl. GST</span>
            </div>
            <div className={'grid gap-3 ' + columns}>
                {picks.map(p => (
                    <Link key={p.id} href={productPath(p)}
                        className="flex min-w-0 items-center gap-3 rounded-2xl bg-white border border-green-200 p-3 hover:border-green-700 focus-visible:outline-green-800">
                        {p.image && <div className="relative shrink-0 h-20 w-20 rounded-xl bg-gray-50">
                            <SmartImage src={p.image} alt="" fill sizes="80px" className="object-contain p-1" />
                        </div>}
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap gap-1">
                                {p.badges.map(label => <span key={label} className="rounded-full px-2 py-0.5 text-[11px] font-bold bg-green-900 text-white">{label}</span>)}
                            </div>
                            <h3 className="text-sm leading-snug font-bold text-gray-950 break-words">{p.model.replace(/\s+\d{1,2}(?:t|s|n|r)$|(?<=\dGB)\s+\d{1,2}$/i, '')}</h3>
                            <p className="text-xs leading-relaxed text-green-900">{p.fit.reasons.join(' · ')}</p>
                            <p className="text-xs text-gray-600">
                                <strong className="text-base text-gray-950">{currency.format(p.startingPrice)}</strong>
                                {' · '}{gradeLabel(p.offers[0].condition)} · {p.totalStock} in stock
                            </p>
                            <p className="text-xs text-gray-600">{p.detail}</p>
                        </div>
                    </Link>
                ))}
            </div>
        </section>
    );
}
