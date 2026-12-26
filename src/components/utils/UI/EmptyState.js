import Link from 'next/link';

/**
 * Empty screen: says why it's empty and gives one clear next step.
 * icon: an SVG path set; tone: 'green' (default) or 'warm' for problems.
 */
export function EmptyState({ icon, title, children, action, tone = 'green', className = '', extra }) {
    const ring = tone === 'warm' ? 'bg-[#FFF4EE] text-[#9A3412]' : 'bg-[#F1F6F2] text-[#1B5E3B]';
    return (
        <div className={`flex flex-col items-center text-center ${className}`}>
            <span className={`mb-4 flex h-20 w-20 items-center justify-center rounded-full ${ring}`}>
                <svg aria-hidden="true" className="h-9 w-9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
            </span>
            <h2 className="mb-1.5 text-xl font-bold text-[#0B2136]">{title}</h2>
            {children && <p className="max-w-[380px] text-[14.5px] leading-relaxed text-gray-500">{children}</p>}
            {action && (
                <Link href={action.href} className="mt-5 inline-flex h-11 items-center rounded-full bg-[#0B2136] px-6 text-[14.5px] font-bold text-white transition-colors hover:bg-[#1B5E3B]">
                    {action.label}
                </Link>
            )}
            {extra}
        </div>
    );
}

export const ICONS = {
    cart: <><path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2" /><circle cx="9.5" cy="20" r="1.3" /><circle cx="17.5" cy="20" r="1.3" /></>,
    box: <><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></>,
};
