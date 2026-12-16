// Every choice points to an actual unit. A processor change may reset downstream
// options, but changing RAM can never silently switch the processor.
const fields = ['processor', 'ram', 'storage', 'gpu', 'display', 'os', 'color', 'battery'];
const value = (unit, key) => unit.specs[key] || '';
const byPrice = (a, b) => a.price - b.price ||
    value(a, 'ram').localeCompare(value(b, 'ram'), 'en', { numeric: true }) || a.id.localeCompare(b.id);

export function configurationFor(units, variant, cartIds = new Set()) {
    const ordered = [...units].sort(byPrice);
    const requested = ordered.find(u => u.configuration === variant);
    const selected = requested || ordered[0];
    const options = [];
    const grades = new Map();
    let pool = ordered;
    if (selected) {
        for (const key of fields) {
            const current = value(selected, key);
            const choices = new Map();
            for (const u of pool) {
                const label = value(u, key);
                if (!choices.has(label)) choices.set(label, u.configuration);
            }
            if (choices.size > 1) options.push({ key, current, choices: [...choices] });
            pool = pool.filter(u => value(u, key) === current);
        }
        for (const u of pool) {
            if (!grades.has(u.condition)) grades.set(u.condition, { price: u.price, stock: 0, variant: u.configuration });
            grades.get(u.condition).stock++;
        }
        pool = pool.filter(u => u.condition === selected.condition);
    }
    const prices = new Map();
    for (const u of pool) {
        if (!prices.has(u.price)) prices.set(u.price, u.configuration);
    }
    const priced = pool.filter(u => u.price === selected.price);
    const codes = new Map(priced.map(u => [u.model_code || '', u.configuration]));
    if (codes.size > 1) options.push({ key: 'model code', current: selected.model_code || '', choices: [...codes] });
    const matching = priced.filter(u => u.configuration === selected.configuration && !cartIds.has(String(u.id)));
    return { selected, options, grades, prices: [...prices], matching, unavailable: !!variant && !requested };
}

// Older clients send only serials. For the storefront, compare the configuration
// snapshot of each serial with the server inventory before submitting any line.
export function matchesSnapshot(ids, found, expected) {
    if (expected === undefined) return true;
    return Array.isArray(expected) && expected.length === ids.length && ids.every((id, i) => {
        const unit = found.get(id)?.unit;
        return unit && expected[i]?.id === id && expected[i].configuration === unit.configuration &&
            expected[i].price === unit.price;
    });
}
