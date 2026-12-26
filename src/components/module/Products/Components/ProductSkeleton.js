import { Sk } from '@/components/utils/UI/Skeleton';

// Placeholders with the same boxes as ListingCard / ListingRow, so nothing
// moves when the real products replace them.

/** Grid card (phones, tablets and the desktop grid view). */
export const ProductSkeleton = () => (
    <div aria-hidden="true" className="flex w-full flex-col bg-white border border-[#E3EBE6] rounded-[14px] overflow-hidden">
        <div className="relative aspect-square bg-[#FAFAF9] border-b border-[#EEF2EF]">
            <Sk className="absolute inset-6 rounded-xl" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5 px-3.5 pt-3 pb-3.5">
            <Sk className="h-[11px] w-14" />
            <div className="min-h-[39px] flex flex-col gap-1.5 pt-0.5">
                <Sk className="h-3.5 w-[92%]" />
                <Sk className="h-3.5 w-3/5" />
            </div>
            <Sk className="h-3 w-4/5" />
            <div className="flex gap-1"><Sk className="h-5 w-12" /><Sk className="h-5 w-5" /><Sk className="h-5 w-5" /></div>
            <div className="border-t border-[#EEF2EF] pt-2.5 mt-1 flex flex-col gap-1.5">
                <Sk className="h-6 w-24" />
                <Sk className="h-3 w-3/4" />
            </div>
        </div>
    </div>
);

/** Row (desktop list view). */
export const ProductRowSkeleton = () => (
    <div aria-hidden="true" className="grid grid-cols-[180px_minmax(0,1fr)_230px] gap-5 px-5 py-[18px] border-b border-[#EEF2EF] last:border-b-0">
        <Sk className="aspect-square rounded-[10px]" />
        <div className="flex flex-col gap-2.5 pt-1">
            <Sk className="h-5 w-3/5" />
            <div className="flex gap-1"><Sk className="h-[22px] w-16" /><Sk className="h-[22px] w-16" /></div>
            <Sk className="h-3.5 w-2/5" />
            <Sk className="h-3.5 w-1/3" />
            <Sk className="h-3.5 w-[38%]" />
            <Sk className="h-3.5 w-1/4" />
        </div>
        <div className="flex flex-col gap-2 pt-1">
            <Sk className="h-7 w-32" />
            <Sk className="h-3 w-40" />
            <Sk className="h-3.5 w-28 mt-1.5" />
        </div>
    </div>
);
