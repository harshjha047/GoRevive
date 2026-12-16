import { index } from './index.js';

// Only words with evidence in the training corpus may be consumed.
// Leave hardware identifiers and unrecognised words in the exact matcher.
const protectedWords = new Set(('intel amd nvidia apple microsoft dell hp lenovo samsung acer asus ' +
    'laptop desktop monitor keyboard phone headset mouse macbook pc tablet touch screen webcam battery ' +
    'ram storage ssd hdd gpu graphics card display processor core ryzen windows linux office ' +
    'mini e mobile beats pro max air slim premium business open box grade team server').split(' '));
const filler = new Set(('a an the i am my to in on it is of and or do can need needs want me ' +
    'with use using run running make making several multiple local large software student students computer computers ' +
    'work professional karne karna chalane chalana hai wala wali ke liye aur ka ki ' +
    'के लिए मुझे चाहिए और एक').split(' '));

export function profile(key) {
    if (!Object.hasOwn(index.profiles, key)) return null;
    const p = index.profiles[key];
    return { name: p.name, ram: p.ram, disk: p.disk, graphics: !!p.graphics, gaming: !!p.gaming, semantic: key };
}

export function cosine(left, right) {
    if (!left?.length || left.length !== right?.length) return -1;
    let dot = 0, a = 0, b = 0;
    for (let i = 0; i < left.length; i++) {
        dot += left[i] * right[i];
        a += left[i] ** 2;
        b += right[i] ** 2;
    }
    return a && b ? dot / Math.sqrt(a * b) : -1;
}

export function nearest(vector, entries, threshold, margin) {
    const ranked = entries.map(([key, v]) => ({ key, score: cosine(vector, v) }))
        .sort((a,b) => b.score - a.score);
    const [first, second] = ranked;
    if (!first || !Number.isFinite(first.score) || first.score < threshold ||
        first.score - (second?.score ?? 0) < margin) return null;
    return first.key;
}

const centroids = Object.entries(index.profiles).map(([k,p]) => [k,p.vector]);
const ambiguous = new Set(('android watch online day design edit editing learning building research virtual data ' +
    'training adobe code development live chart charts charting three dimensional professional ' +
    'content class drawings video play market notes word network accounts animation art model ' +
    'machine applications email reading studio stock digital high production engineering multiple series').split(' '));

export function semanticTerms(terms) {
    if (terms.some(t => ['monitor','phone','keyboard','headset','mouse','tablet'].includes(t))) return null;
    const used = terms.filter(t => !protectedWords.has(t) && Object.hasOwn(index.tokens, t) &&
        (!/\d/.test(t) || ['2d','3d','3ds','cinema4d'].includes(t)));
    if (!used.length) return null;
    const evidence = new Map();
    const add = (word, weight) => {
        if (!Object.hasOwn(index.anchors, word)) return;
        const key = index.anchors[word];
        evidence.set(key, (evidence.get(key) || 0) + weight);
    };
    for (const t of used) if (!ambiguous.has(t)) add(t, 1);
    for (let i = 1; i < terms.length; i++) {
        if (used.includes(terms[i]) || used.includes(terms[i-1])) add(terms[i-1] + ' ' + terms[i], 3);
    }
    const [winner, runner] = [...evidence].sort((a,b) => b[1]-a[1]);
    if (!winner && used.length === 1 && ambiguous.has(used[0])) return null;
    const sum = Array(index.tokens[used[0]].length).fill(0);
    for (const t of used) index.tokens[t].forEach((n,i) => { sum[i] += n; });
    const projected = nearest(sum, centroids, 0.46, 0.1);
    const key = winner && (!runner || winner[1] > runner[1]) ? winner[0] : projected;
    if (!key) return null;
    const rest = terms.filter(t => !used.includes(t) && !filler.has(t) &&
        !(key === 'design' && t === 'graphics'));
    return { intent: profile(key), terms: rest };
}

export function combineIntent(original, extra) {
    if (!extra) return original;
    if ((original?.name === 'Coding' && extra.semantic === 'development') ||
        (original?.name === 'Office' && extra.semantic === 'business') ||
        (original?.name === 'Video editing' && extra.semantic === 'video')) return original;
    if (!original || original.name === extra.name || original.name === 'Study') return extra;
    return {
        name: original.name + ' + ' + extra.name,
        ram: Math.max(original.ram, extra.ram), disk: Math.max(original.disk, extra.disk),
        graphics: original.graphics || extra.graphics, gaming: original.gaming || extra.gaming,
        semantic: extra.semantic,
    };
}
