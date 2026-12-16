// Use cases are preferences. Explicit specs, budget, grade and units remain mandatory.
const profiles = [
    { name: 'Gaming', pattern: /\b(?:gaming|gamming|gamers?|play(?:ing)? games|games? khelne|games)\b/g, ram: 16, disk: 512, graphics: true, gaming: true },
    { name: 'Coding', pattern: /\b(?:coding|programming|developers?|web development|software development|web dev|vs code|coders?)\b/g, ram: 16, disk: 512 },
    { name: 'Video editing', pattern: /\b(?:video editing|editing videos|premiere pro|davinci resolve)\b/g, ram: 16, disk: 512, graphics: true },
    { name: 'Office', pattern: /\b(?:office work|office use|office|excel|accounting|accountants?|tally|work from home|wfh)\b/g, ram: 8, disk: 256 },
    { name: 'Study', pattern: /\b(?:students?|college|studying|study|online classes|school|padhai)\b/g, ram: 8, disk: 256 },
];

export function extractIntent(text) {
    // Keep accessory and phone searches in their own categories.
    if (/\b(?:monitor|phone|keyboard|mouse|headset)\b/.test(text) && /\bgaming\b/.test(text)) {
        return { text: text.replace(/\b(?:best|gaming)\b/g, ' ') };
    }
    const intents = [];
    for (const profile of profiles) {
        text = text.replace(profile.pattern, () => {
            if (!intents.includes(profile)) intents.push(profile);
            return ' ';
        });
    }
    text = text.replace(/\b(?:best|recommended|recommend|suggest|good|top rated)\b/g, ' ');
    if (!intents.length) return { text };
    text = text.replace(/\b(?:an|the|for|work|use|karne|karna|hai|achha|accha|acha|chahie|suitable)\b/g, ' ');
    return { text, intent: {
        name: intents.map(p => p.name).join(' + '),
        ram: Math.max(...intents.map(p => p.ram)),
        disk: Math.max(...intents.map(p => p.disk)),
        graphics: intents.some(p => p.graphics),
        gaming: intents.some(p => p.gaming),
    } };
}

export const isComputer = product =>
    /\b(?:laptops?|notebooks?|macbooks?|desktops?|workstations?|imac|mac mini|all in one|pc)\b/i.test(product.category || '');

// Ordinal preferences for a shopping comparison, not measured benchmark scores.
// Use generation only for known Intel Core chips. Unknown parts get no bonus.
export function processorPreference(offer) {
    const cpu = String(offer.processor || offer.cpuFamily || '').toLowerCase();
    const core = /\bi([3579])\b/.exec(cpu);
    const ryzen = /\bryzen\s*([3579])\b/.exec(cpu);
    const apple = /\bm([1-5])\b/.exec(cpu);
    const tier = { 3: 3, 5: 7, 7: 9, 9: 10 };
    if (core) {
        const gen = Number(offer.cpuGeneration);
        const bonus = gen >= 12 ? 8 : gen >= 10 ? 5 : gen >= 8 ? 2 : 0;
        return tier[core[1]] + bonus;
    }
    if (ryzen) return tier[ryzen[1]];
    if (apple) return 9 + Number(apple[1]) + (/\b(pro|max|ultra)\b/.test(cpu) ? 2 : 0);
    return 0;
}

export function graphicsClass(gpu) {
    const value = String(gpu || '');
    if (/\b(?:rtx|gtx|quadro|radeon\s+(?:rx|pro)|arc\s+a\d)/i.test(value)) return 'dedicated';
    if (/\b(?:integrated|iris|uhd|intel hd|vega)\b/i.test(value)) return 'integrated';
    return 'unknown';
}

// Relative preference for condition, independent of CPU performance.
// Explicit grade selections are already enforced by the offer filters.
const conditionAdjustment = new Map([['A', 2], ['B', 0], ['C', -5], ['D', -16]]);

function processorEvidence(o, title) {
    // Never replace a specific variant CPU with a shared marketing name.
    const source = String(o.processor || '').trim();
    if (source && !/^(?:intel|amd|apple|unknown|n\/?a|-)$/i.test(source)) return o;
    if (o.cpuFamily) return { ...o, processor: o.cpuFamily };
    const parts = String(title || '').match(/\b(?:(?:Intel\s+)?Core\s+i[3579]|(?:AMD\s+)?Ryzen\s+[3579]|Apple\s+M[1-5](?:\s+(?:Pro|Max|Ultra))?)\b/gi);
    if (parts?.length !== 1) return o;
    // A clipped suffix such as "8t" is insufficient to establish generation.
    const generation = /\b(\d{1,2})(?:st|nd|rd|th)?\s+gen(?:eration)?\b/i.exec(title);
    const gen = o.cpuGeneration || (generation && Number(generation[1]));
    return { ...o, processor: parts[0] + (gen ? ' Gen ' + gen : ''), cpuGeneration: gen };
}

// Use a named GPU on the actual offer. A model title alone cannot verify
// graphics on a refurbished configuration. No FPS or game support is inferred.
export function gamingGraphics(value) {
    return /\b(?:(?:rtx|gtx|rx)[ -]?\d{3,4}|arc\s+[ab]\d{3})[a-z]{0,3}\b/i.test(value || '') &&
        !/\b(?:quadro|no gpu|without|missing|faulty|not working)\b/i.test(value);
}

function evaluate(o, intent, title) {
    const ram = o.ramGB || 0;
    const drives = o.drives || [];
    const ssd = drives.some(d => d.type === 'SSD') || /\b(?:ssd|nvme)\b/i.test(o.storage);
    const fastDisk = drives.some(d => d.type === 'SSD' && d.capacityGB >= intent.disk);
    const gpu = graphicsClass(o.gpu);
    const evidence = processorEvidence(o, title);
    const cpu = processorPreference(evidence);
    let points = ram >= intent.ram ? 40 : ram >= 8 ? 15 : 0;
    if (ssd) points += 25;
    if (fastDisk) points += 10;
    points += cpu + (conditionAdjustment.get(o.condition) ?? 0);
    const graphicsFit = intent.gaming ? gamingGraphics(o.gpu) : gpu === 'dedicated';
    if (intent.graphics && graphicsFit) points += intent.gaming ? 70 : 30;

    const reasons = [];
    if (ram) reasons.push(ram + 'GB RAM');
    const disk = drives.find(d => d.type === 'SSD' && d.capacityGB > 0);
    if (ssd) reasons.push(disk ? disk.capacityGB + 'GB SSD' : 'SSD storage');
    if (cpu) reasons.push(evidence.processor || evidence.cpuFamily);
    if (intent.graphics && graphicsFit) reasons.push(o.gpu);
    const qualified = ram >= intent.ram && ssd && (!intent.graphics || graphicsFit);
    return { points, reasons, qualified };
}

// Keep price, availability and explanations tied to the same offer.
export function preferredOffers(offers, intent, title = '') {
    let best;
    let chosen;
    for (const offer of offers) {
        const fit = evaluate(offer, intent, title);
        if (!best || Number(fit.qualified) > Number(best.qualified) ||
            (fit.qualified === best.qualified && (fit.points > best.points ||
                (fit.points === best.points && offer.price < chosen.price)))) {
            best = fit;
            chosen = offer;
        }
    }
    return { ...best, selected: [chosen] };
}
