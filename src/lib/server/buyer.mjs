import { gradeOf } from '../inventoryOffers.js';

// Only the group returned by the CRM and stored in the authenticated session
// selects the checkout policy. A form choice is registration intent only.
const key = value => String(value ?? '').trim().toLowerCase();
const groups = value => String(value || '').split(',').map(key).filter(Boolean);

export function consumerConfig(env = process.env) {
    const register = (env.B2C_REGISTER_GROUP ?? 'Customer').trim();
    const login = groups(env.B2C_LOGIN_GROUPS ?? 'Customer');
    const business = ['retailer', ...groups(env.RETAILER_GROUPS)];
    if (!register || !login.length || [key(register), ...login].some(g => business.includes(g))) return null;
    return { register, login };
}

// Read group labels only from CRM login records or signed sessions.
const labels = new Set(['customergroupid', 'customergroup', 'customergroupname',
    'customertype', 'customertypename', 'custtype', 'custgroup']);
function groupEntries(record) {
    return Object.entries(record).filter(([name]) =>
        labels.has(key(name).replace(/[ _-]/g, '')));
}

// Keep a recognised label when PHP also sends an empty or numeric group ID.
// Contradictory recognised groups must be resolved by the CRM.
export function resolveGroup(record, env = process.env) {
    const fields = groupEntries(record).map(([, value]) => value)
        .filter(v => (typeof v === 'string' || typeof v === 'number') && key(v));
    if (!fields.length && typeof record.user_type === 'string') fields.push(record.user_type);
    const retailers = groups(env.RETAILER_GROUPS || 'Retailer');
    const customers = consumerConfig(env)?.login || [];
    const business = fields.find(v => retailers.includes(key(v)));
    const personal = fields.find(v => customers.includes(key(v)));
    if (business != null && personal != null) return '';
    return String(business ?? personal ?? fields[0] ?? '').trim();
}

export function buyerType(user, env = process.env) {
    if (!user?.crm_party_code) return 'unknown';
    const group = key(resolveGroup(user, env));
    if (groups(env.RETAILER_GROUPS || 'Retailer').includes(group)) return 'business';
    if (consumerConfig(env)?.login.includes(group)) return 'individual';
    return 'unknown';
}

// Never log raw CRM values, the OTP, the party code or contact details.
export function groupDiagnostic(record, env = process.env) {
    const entries = groupEntries(record);
    if (Object.hasOwn(record, 'user_type')) entries.push(['user_type', record.user_type]);
    const fields = entries.map(([name, value]) => ({
        name,
        state: !key(value) ? 'empty' : buyerType({ crm_party_code: 'check', customer_group: value }, env),
    }));
    return { fields, resolved: buyerType(record, env) };
}

export function individual(user, env = process.env) {
    return buyerType(user, env) === 'individual';
}

export function checkoutIdentity(user) {
    const accountType = buyerType(user);
    return { accountType, individual: accountType === 'individual' };
}

export function registration(type, data, env = process.env) {
    if (type === 'business' || type === undefined) return { ...data, customer_group_id: 'Retailer' };
    if (type !== 'individual') return null;
    const config = consumerConfig(env);
    if (!config || !data.name || !data.address_1 || !data.city || !data.state ||
        !/^[1-9]\d{5}$/.test(data.pincode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return null;
    return { ...data, pancard: '', gst_no: '', customer_group_id: config.register };
}

const grade = value => key(gradeOf(value));

export function matchesCustomerCart(items, stock) {
    const seen = new Set();
    return items.every(({ product, quantity }) => {
        const id = String(product.id);
        const unit = stock.get(id)?.unit;
        if (!unit || seen.has(id) || quantity !== 1 || unit.price !== product.price ||
            String(unit.model_code) !== String(product.model_code) ||
            grade(unit.condition) !== grade(product.condition)) return false;
        seen.add(id);
        return true;
    });
}
