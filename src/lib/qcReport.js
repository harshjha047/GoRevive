const text = value => typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
const clean = value => /^(?:null|undefined|n\/?a|-|0000-00-00.*)$/i.test(text(value)) ? '' : text(value);
const categories = [
    ['Battery and power', /batt[ae]ry|charging|charger|adapter|power/i],
    ['Screen and camera', /display|screen|pixel|panel|camera|webcam|lcd/i],
    ['Keyboard and controls', /key|touchpad|trackpad|button|fingerprint/i],
    ['Ports and connectivity', /port|usb|wi-?fi|wireless|bluetooth|hdmi|ethernet|network|sim card/i],
    ['Audio', /speaker|audio|microphone|\bmic\b|sound/i],
    ['Body and condition', /body|cover|hinge|cosmetic|dent|scratch|chassis|bezel|palmrest|physical/i],
    ['Hardware and software', /\bcpu\b|\bgpu\b|processor|memory|\bram\b|drive|storage|ssd|hdd|bios|fan|boot/i],
];

function status(name, result) {
    const value = result.toLowerCase().replace(/\s+/g, ' ');
    if (/^(?:n\/?a|not applicable)$/.test(value)) return 'na';
    if (/^(?:|null|undefined|-|not tested|untested|pending|not checked|unknown)$/.test(value)) return 'missing';
    if (/^(?:fail(?:ed)?|faulty|broken|not working|damaged|defective|dead)$/.test(value)) return 'issue';
    // Yes/no and condition descriptions depend on the question. Keep them visible.
    if (/^(?:pass(?:ed)?|ok|working|functional|good)$/.test(value) &&
        !/damage|scratch|dent|crack|fault|missing|issue|defect/i.test(name)) return 'pass';
    return 'review';
}

export function deviceDetails(record) {
    if (!record) return null;
    const { unit, raw } = record;
    const specs = unit.specs;
    const processor = [clean(raw.cpu_core), clean(raw.cpu_gen)].filter(Boolean).join(' ');
    return {
        model: clean(raw.model), brand: clean(unit.brand), category: clean(unit.category),
        grade: clean(raw.Stock_Type) ? unit.condition : '',
        specs: [
            ['Processor', clean(raw.cpu_core) ? processor : clean(specs.processor)],
            ['CPU number', clean(raw.cpu_numb)], ['CPU speed', clean(raw.cpu_speed)],
            ['RAM', clean(specs.ram)], ['Storage', clean(specs.storage)],
            ['Display', [clean(specs.display), clean(raw.display_type)].filter(Boolean).join(' · ')],
            ['Graphics', clean(specs.gpu)], ['Operating system', clean(specs.os)],
            ['Colour', clean(specs.color)], ['Battery specification', clean(specs.battery)],
            ['Keyboard', clean(raw.keyboard)], ['Network', clean(raw.network_type)],
            ['Brand warranty through', clean(raw.brand_warranty_till_date)],
        ].filter(([, value]) => value),
    };
}

export function inspection(rows, serial, imageHost) {
    const checks = [], photos = new Set();
    const host = new URL(imageHost);
    const facts = new Map();
    const fields = [
        ['Inspection date', ['inspection_date', 'qc_date']],
        ['Battery health', ['battery_health']],
        ['Battery cycles', ['battery_cycles', 'cycle_count']],
        ['Battery backup', ['battery_backup']],
        ['Storage health', ['ssd_health', 'storage_health']],
        ['Charger included', ['charger_included']],
        ['Accessories', ['accessories_included']],
        ['Cosmetic condition', ['cosmetic_condition']],
    ];
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
        const id = clean(row.imei1) || clean(row.imei) || clean(row.serialNumber) || clean(row.serial_number);
        if (id && id.toLowerCase() !== serial.toLowerCase()) throw new Error('QC serial mismatch');
        for (const [label, keys] of fields) {
            for (const key of keys) {
                const value = clean(row[key]);
                if (!value) continue;
                if (!facts.has(label)) facts.set(label, new Set());
                facts.get(label).add(value);
            }
        }
        const name = text(row.name);
        const result = text(row.rmk);
        if (name || result) {
            const group = categories.find(([, pattern]) => pattern.test(name))?.[0] || 'Other observations';
            checks.push({ name: name || 'Inspection note', result, group, status: status(name, result) });
        }
        for (const key of Object.keys(row).filter(k => /^image_?\d+$/i.test(k)).sort((a,b) =>
            a.localeCompare(b, 'en', { numeric: true }))) {
            const path = clean(row[key]);
            if (!path || path === '0') continue;
            try {
                const url = new URL(path, host);
                if (url.origin === host.origin && !url.username && !url.password && url.pathname !== '/') photos.add(url.href);
            } catch { /* Ignore malformed image references. */ }
        }
    }
    const counts = { issue: 0, review: 0, pass: 0, missing: 0, na: 0 };
    for (const check of checks) counts[check.status]++;
    const details = [...facts].map(([label, values]) => [label, [...values].join(' / ')]);
    return { checks, counts, photos: [...photos], details };
}
