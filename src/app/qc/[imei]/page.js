"use client";

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/apiClient';
import SmartImage from '@/components/utils/UI/SmartImage';
import { CONTACT } from '@/lib/site';

const labels = {
    issue: ['Issues', 'bg-red-50 text-red-800'],
    review: ['Review', 'bg-amber-50 text-amber-900'],
    pass: ['Passed', 'bg-emerald-50 text-emerald-900'],
    missing: ['Unreported', 'bg-gray-100 text-gray-700'],
    na: ['N/A', 'bg-gray-100 text-gray-700'],
};
const panel = 'rounded-2xl border border-gray-200 bg-white p-5 md:p-7 print:break-inside-avoid';
const button = 'rounded-full border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50';

function Report({ report }) {
    const { serial, device, counts, checks, photos, details } = report;
    const [filter, setFilter] = useState('all');
    const visible = checks.filter(c => filter === 'all' || filter === c.status);
    const groups = [...new Set(checks.map(c => c.group))];
    const [active, setActive] = useState(0);
    const grade = device?.grade;
    return (
        <>
            <header className="rounded-2xl bg-[#0c3023] p-6 text-white md:p-8 print:bg-white print:text-black">
                <p className="text-xs font-semibold uppercase tracking-widest">GoRevive · Device inspection</p>
                <h1 className="mt-3 text-2xl font-bold md:text-3xl">{device?.model || 'QC report'}</h1>
                <p className="mt-2 break-all">Serial / IMEI <strong className="font-mono">{serial}</strong></p>
                <p className="mt-3 text-sm">This report covers this serial only. Other units of the same model may differ.</p>
            </header>

            <section className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-bold">Listed configuration</h2>
                    {grade && <Link href="/grading" className="rounded-full bg-green-50 px-4 py-2 text-sm font-bold text-green-900">
                        {grade.length === 1 ? 'Grade ' + grade : grade} · Grading guide
                    </Link>}
                </div>
                {device?.specs?.length ? (
                    <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {device.specs.map(([key, value]) => (
                            <div key={key}><dt className="text-xs text-gray-600">{key}</dt>
                                <dd className="mt-1 break-words text-sm font-semibold">{value}</dd></div>
                        ))}
                    </dl>
                ) : <p className="mt-3 text-sm">Current inventory details are unavailable for this serial.</p>}
            </section>

            <section className={panel}>
                <h2 className="text-xl font-bold">Inspection results</h2>
                {details.length > 0 && (
                    <dl className="my-4 grid gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">
                        {details.map(([label, value]) => (
                            <div key={label}><dt className="text-sm text-gray-600">{label}</dt>
                                <dd className="break-words font-semibold">{value}</dd></div>
                        ))}
                    </dl>
                )}
                <p className="mt-1 text-sm text-gray-600">{checks.length} recorded entries. Review includes notes and readings that need interpretation.</p>
                {checks.length > 0 ? (
                    <>
                        <div className="my-4 flex flex-wrap gap-2">
                            {['all', ...Object.keys(labels)].map(key => (
                                <button type="button" key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}
                                    className={'rounded-lg px-3 py-2 text-sm font-semibold aria-pressed:ring-2 aria-pressed:ring-green-800 ' +
                                        (labels[key]?.[1] || 'bg-white') + (key === 'all' ? ' print:hidden' : '')}>
                                    {labels[key]?.[0] || 'All'} · {counts[key] ?? checks.length}
                                </button>
                            ))}
                        </div>
                        {checks.some(c => c.status === 'issue' || c.status === 'review') && (
                            <div className="my-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 print:hidden">
                                <h3 className="font-bold">Before you buy</h3>
                                {checks.filter(c => c.status === 'issue' || c.status === 'review')
                                    .sort((a,b) => Number(b.status === 'issue') - Number(a.status === 'issue'))
                                    .slice(0, 4).map((c,i) => <p className="mt-1 break-words" key={i}>{c.name} · {c.result}</p>)}
                                {counts.review + counts.issue > 4 && <p className="mt-2">See all remarks below.</p>}
                            </div>
                        )}
                        {!visible.length && <p className="print:hidden">No entries in this group.</p>}
                        {groups.map(group => (
                            <section key={group} className={visible.some(c => c.group === group) ? '' : 'hidden print:block'}>
                                <h3 className="mt-5 border-b border-gray-200 pb-2 text-sm font-bold text-green-900">{group}</h3>
                                {checks.filter(c => c.group === group).map((c, i) => (
                                    <div key={i} className={'items-start justify-between gap-4 border-b border-gray-100 py-3 text-sm print:flex ' +
                                        (filter === 'all' || c.status === filter ? 'flex' : 'hidden')}>
                                        <span className="min-w-0 flex-1 break-words">{c.name}</span>
                                        <span className={'max-w-[60%] whitespace-pre-wrap break-words rounded-lg px-3 py-1 font-semibold ' + labels[c.status][1]}>
                                            {c.status === 'missing' && !c.result ? 'Not recorded' : c.result}
                                            <span className="block text-xs font-normal">{labels[c.status][0]}</span>
                                        </span>
                                    </div>
                                ))}
                            </section>
                        ))}
                    </>
                ) : <p className="mt-3">No individual inspection results were supplied. Device condition is unconfirmed.</p>}
            </section>

            <section className={panel}>
                <h2 className="text-xl font-bold">Condition photos · {photos.length}</h2>
                {photos.length ? (
                    <>
                        <a className="relative mt-4 block h-72 rounded-xl bg-gray-50 md:h-96 print:hidden"
                            href={photos[active]} target="_blank" rel="noreferrer" aria-label="Open full-size inspection photo">
                            <SmartImage src={photos[active]} alt={'Inspection photo ' + (active+1)} fill sizes="900px" className="object-contain" />
                        </a>
                        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                            {photos.map((src, i) => (
                                <button key={src} type="button" aria-pressed={i === active} onClick={() => setActive(i)}
                                    className="relative aspect-square overflow-hidden rounded-lg border aria-pressed:ring-2 aria-pressed:ring-green-800">
                                    <SmartImage src={src} alt={'View photo ' + (i+1)} fill sizes="180px" className="object-contain" />
                                </button>
                            ))}
                        </div>
                    </>
                ) : <p className="mt-2 text-sm">No condition photos are available for this serial.</p>}
            </section>
            <p className="text-sm text-gray-600">For missing checks, battery health or accessory details, contact{' '}
                <a className="font-semibold underline" href={'mailto:' + CONTACT.email + '?subject=QC%20' + encodeURIComponent(serial)}>{CONTACT.email}</a> with this serial.
            </p>
        </>
    );
}

export default function QCReportPage() {
    const { imei } = useParams();
    const router = useRouter();
    const [state, setState] = useState(null);
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        api.get('/qc', { params: { imei, view: 'buyer' }, signal: controller.signal })
            .then(({ data }) => {
                if (!data?.success || data.serial !== imei) throw new Error('Report unavailable');
                if (!controller.signal.aborted) setState({ imei, report: data });
            })
            .catch(error => {
                if (!controller.signal.aborted) setState({ imei, error: error.response?.status === 404
                    ? 'No inspection report is available for this serial.' : 'Unable to load this report. Please try again.' });
            });
        return () => controller.abort();
    }, [imei, attempt]);
    const current = state?.imei === imei ? state : null;
    return (
        <div className="mx-auto max-w-5xl space-y-5 px-4 py-8 text-gray-900">
            <div className="flex justify-between print:hidden">
                <button type="button" className={button} onClick={() => router.back()}>← Back</button>
                {current?.report && <button type="button" className={button} onClick={() => window.print()}>Print / Save PDF</button>}
            </div>
            {!current ? <p role="status">Loading inspection…</p> : current.error ? (
                <div role="alert" className={panel}><p className="mb-4">{current.error}</p>
                    <button type="button" className={button} onClick={() => { setState(null); retry(n => n + 1); }}>Retry</button>
                </div>
            ) : <Report key={imei} report={current.report} />}
        </div>
    );
}
