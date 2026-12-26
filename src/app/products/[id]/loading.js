import { Sk } from '@/components/utils/UI/Skeleton';

// Product page while it loads: same frame as the real page (photo on the
// left, details on the right; stacked on phones), shimmering in place.
export default function Loading() {
    return (
        <div role="status" aria-label="Loading product" className="min-h-screen bg-white lg:pb-16">
            <div className="container mx-auto max-w-[1820px] px-4 py-2">
                <div className="mb-4 flex gap-2 py-1.5"><Sk className="h-3 w-12" /><Sk className="h-3 w-32" /><Sk className="h-3 w-40" /></div>
                <section className="grid items-start gap-6 rounded-[20px] border border-[#DDEFE3] bg-white p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                    <div className="mx-auto w-full max-w-[560px]">
                        <Sk className="aspect-square w-full rounded-2xl" />
                        <div className="mt-3 flex gap-2">{[0, 1, 2, 3].map((i) => <Sk key={i} className="h-16 w-16 rounded-xl" />)}</div>
                    </div>
                    <div className="flex flex-col gap-4">
                        <Sk className="h-3.5 w-24" />
                        <Sk className="h-7 w-4/5" />
                        <Sk className="h-4 w-1/2" />
                        <div className="flex gap-2 pt-2">{[0, 1, 2].map((i) => <Sk key={i} className="h-10 w-24 rounded-full" />)}</div>
                        <Sk className="h-9 w-40 mt-2" />
                        <Sk className="h-3.5 w-52" />
                        <div className="flex flex-col gap-2 pt-3">{[90, 75, 82, 60].map((w) => <Sk key={w} className="h-3.5" style={{ width: `${w}%` }} />)}</div>
                        <div className="flex gap-3 pt-4"><Sk className="h-12 flex-1 rounded-full" /><Sk className="h-12 flex-1 rounded-full" /></div>
                    </div>
                </section>
            </div>
        </div>
    );
}
