import { Sk } from '@/components/utils/UI/Skeleton';

// Any page that takes a moment shows this at once (the header stays put),
// instead of the old page sitting frozen until the new one is ready.
export default function Loading() {
    return (
        <div role="status" aria-label="Loading" className="mx-auto min-h-[70vh] max-w-[1312px] px-4 pt-8 sm:px-6 lg:px-0">
            <Sk className="h-8 w-64" />
            <Sk className="mt-3 h-4 w-96 max-w-full" />
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="flex flex-col gap-3 rounded-2xl border border-gray-100 p-5">
                        <Sk className="h-40 w-full rounded-xl" />
                        <Sk className="h-4 w-3/4" />
                        <Sk className="h-3.5 w-1/2" />
                    </div>
                ))}
            </div>
        </div>
    );
}
