import { buyerType, consumerConfig } from './buyer.mjs';

// Only fixed diagnostic labels may leave this module. No payloads or free text.
const names = new Set(['customergroupid','customergroup','customergroupname','customertype',
    'customertypename','custtype','custgroup','usertype','partytype','groupname','groupid','customerclass']);
function fields(row) {
    const result = [];
    if (!row || typeof row !== 'object' || Array.isArray(row)) return result;
    for (const [key, value] of Object.entries(row)) {
        const name = key.toLowerCase().replace(/[ _-]/g, '');
        if (!names.has(name)) continue;
        const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
        const type = buyerType({ crm_party_code: 'test', customer_group: text });
        const state = value == null ? 'null' : typeof value === 'object' ? 'structured'
            : !text ? 'empty' : type !== 'unknown' ? type
            : /^\d+$/.test(text) ? 'unmapped-number' : 'unmapped-label';
        const label = text === 'Customer' || text === 'Retailer' ? text : undefined;
        result.push({ name, state, label });
    }
    return result;
}

export function authTrace(route) {
    const enabled = process.env.NODE_ENV === 'development' && process.env.AUTH_DEBUG !== '0';
    const start = Date.now();
    const request = enabled ? crypto.randomUUID().slice(0, 8) : '';
    function log(stage, summary = {}) {
        if (enabled) console.info('[auth]', JSON.stringify({ request, route, stage, ms: Date.now() - start, ...summary }));
    }
    return {
        step(stage) { log(stage); },
        registration(intent, body) {
            if (!enabled) return;
            log('register.send', {
                intent: intent === undefined ? 'legacy' : ['business','individual'].includes(intent) ? intent : 'invalid',
                group: fields(body), client_id: ['0','1'].includes(body.client_id) ? body.client_id : 'other',
                createdBy: ['APP','WEB'].includes(body.createdBy) ? body.createdBy : 'other',
                consumerConfigured: Boolean(consumerConfig()),
            });
        },
        reply(stage, payload, ok) {
            if (!enabled) return;
            const data = payload?.data;
            const array = Array.isArray(data);
            const row = array ? data[0] : data;
            log(stage, {
                ok: Boolean(ok), code: ['number', 'string'].includes(typeof payload?.code) && /^[1-5]\d\d$/.test(String(payload.code))
                    ? Number(payload.code) : null,
                shape: array ? 'array' : data == null ? 'missing' : typeof data,
                rows: array ? data.length : undefined, envelope: fields(payload), record: fields(row),
                hasParty: Boolean(row?.crm_party_code),
            });
        },
        identity(stage, user) {
            if (enabled) log(stage, { fields: fields(user), resolved: user ? buyerType(user) : 'guest' });
        },
    };
}
