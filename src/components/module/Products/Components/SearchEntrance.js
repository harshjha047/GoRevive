"use client";

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearEntrance, wantsEntrance, wasEntrancePlayed } from '@/lib/searchTransition';

const OPEN_MS = 560;
const CLOSE_MS = 460;

// Keyframes live with the component so they can't be dropped by the CSS pipeline.
// The page is revealed from the top down over one screen height while a thin
// line (the header's bottom edge) slides down ahead of it.
export const ENTRANCE_KEYFRAMES = `
@keyframes grDropIn{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 calc(100% - 100vh) 0)}}
@keyframes grLiftOut{from{clip-path:inset(0 0 calc(100% - 100vh) 0)}to{clip-path:inset(0 0 100% 0)}}
@keyframes grEdgeDown{0%{transform:translateY(0);opacity:1}85%{opacity:1}100%{transform:translateY(100vh);opacity:0}}
@keyframes grEdgeUp{0%{transform:translateY(100vh);opacity:0}15%{opacity:1}100%{transform:translateY(0);opacity:1}}
.gr-drop-in{animation:grDropIn ${OPEN_MS}ms cubic-bezier(.7,0,.2,1) both}
.gr-lift-out{animation:grLiftOut ${CLOSE_MS}ms cubic-bezier(.7,0,.2,1) both}
.gr-edge-down{animation:grEdgeDown ${OPEN_MS}ms cubic-bezier(.7,0,.2,1) both}
.gr-edge-up{animation:grEdgeUp ${CLOSE_MS}ms cubic-bezier(.7,0,.2,1) both}
@media (prefers-reduced-motion:reduce){.gr-drop-in,.gr-lift-out,.gr-edge-down,.gr-edge-up{animation:none}}`;

const Ctx = createContext({ fromSearch: false, close: null });

/** { fromSearch, close }: close() is set only when the page was opened from the header search. */
export const useSearchEntrance = () => useContext(Ctx);

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Wraps /products. When the page was opened by clicking the header search, it
 * drops in from under the header, like a new section of the same page. Close
 * plays it in reverse and goes back to the page you came from.
 */
export function SearchEntrance({ children }) {
    const router = useRouter();
    // Decided once, on the first render after the client-side page change.
    const [fromSearch] = useState(() => typeof window !== 'undefined' && wantsEntrance());
    // Skipped if the loading skeleton already dropped in (the page then just swaps in).
    const [phase, setPhase] = useState(() => (fromSearch && !reducedMotion() && !wasEntrancePlayed() ? 'opening' : 'idle'));

    useEffect(() => {
        if (!fromSearch) return undefined;
        clearEntrance();
        if (phase !== 'opening') return undefined;
        const t = setTimeout(() => setPhase('idle'), OPEN_MS);
        return () => clearTimeout(t);
    }, [fromSearch, phase]);

    const close = fromSearch ? () => {
        const leave = () => (window.history.length > 1 ? router.back() : router.push('/'));
        if (reducedMotion()) return leave();
        window.scrollTo({ top: 0 });
        setPhase('closing');
        setTimeout(leave, CLOSE_MS);
    } : null;

    const opening = phase === 'opening';
    const closing = phase === 'closing';

    return (
        <Ctx.Provider value={{ fromSearch, close }}>
            <div className="relative">
                {(opening || closing) && <style>{ENTRANCE_KEYFRAMES}</style>}
                <div className={opening ? 'gr-drop-in' : closing ? 'gr-lift-out' : undefined}>{children}</div>
                {(opening || closing) && (
                    <span aria-hidden="true"
                        className={`pointer-events-none absolute inset-x-0 top-0 z-30 h-px bg-[#C9CED6] shadow-[0_1px_6px_rgba(17,24,39,0.10)] ${opening ? 'gr-edge-down' : 'gr-edge-up'}`} />
                )}
            </div>
        </Ctx.Provider>
    );
}
