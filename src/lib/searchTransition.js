// Remembers, across a client-side page change, that /products was opened by
// clicking the header search. The products page then plays its "drops in from
// the header" entrance, and the search box gets focus back so people can keep
// typing. Module state lives for the browser tab's lifetime only.

// The entrance is wanted if the click happened in the last couple of seconds.
// (Read twice in development by React Strict Mode, so it is not cleared on read.)
const ENTRANCE_WINDOW_MS = 2000;
let entranceAt = 0;
let focusPending = false;

/** Call just before navigating to /products from the header search. */
export function openProductsFromSearch() {
    entranceAt = Date.now();
    focusPending = true;
}

/** True right after openProductsFromSearch(), until clearEntrance(). */
export function wantsEntrance() {
    return entranceAt > 0 && Date.now() - entranceAt < ENTRANCE_WINDOW_MS;
}

export function clearEntrance() {
    entranceAt = 0;
    entrancePlayed = false;
}

// The drop-in may already have played on the loading skeleton; the page then
// shouldn't play it a second time.
let entrancePlayed = false;
export function markEntrancePlayed() {
    entrancePlayed = true;
}
export function wasEntrancePlayed() {
    return entrancePlayed;
}

/** True once, right after openProductsFromSearch(). */
export function takeFocus() {
    const v = focusPending;
    focusPending = false;
    return v;
}
