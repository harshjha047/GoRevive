import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authTrace } from '../src/lib/server/authTrace.mjs';

function capture(t, mode, flag) {
    const old = { NODE_ENV: process.env.NODE_ENV, AUTH_DEBUG: process.env.AUTH_DEBUG };
    t.after(() => {
        for (const [name, value] of Object.entries(old)) {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        }
    });
    process.env.NODE_ENV = mode;
    process.env.AUTH_DEBUG = flag;
    const output = [];
    t.mock.method(console, 'info', (prefix, line) => {
        assert.equal(prefix, '[auth]');
        output.push(JSON.parse(line));
    });
    return output;
}

test('registration and login trace isolates missing group and omits personal data', t => {
    const logs = capture(t, 'development', '1');
    const trace = authTrace('register');
    const record = { crm_party_code:'private-code', otp:'987654', mobile:'private-phone',
        token:'private-token', email:'private-email', name:'private-name', customer_type:'' };
    trace.registration('individual', {...record, customer_group_id:'Customer', client_id:'0',createdBy:'WEB'});
    trace.reply('register.reply',{code:200,message:'private-message'},true);
    trace.reply('login.reply',{code:'200',data:[record]},true);
    trace.identity('login.mapped',{...record,customer_group:''});
    trace.identity('session.read',{...record,customer_group:'private-unexpected'});
    assert.equal(logs[0].group.find(f => f.name === 'customergroupid').label,'Customer');
    assert.deepEqual(logs[1].record,[]);
    assert.equal(logs[2].record[0].state,'empty');
    assert.equal(logs[3].resolved,'unknown');
    assert.equal(logs[4].fields.at(-1).state,'unmapped-label');
    assert.equal(new Set(logs.map(l => l.request)).size,1);
    assert.doesNotMatch(JSON.stringify(logs),/private-|987654/);
});

test('distinguishes missing, numeric, matched and conflicting groups', t => {
    const logs = capture(t, 'development', '1');
    const trace = authTrace('login');
    trace.reply('login.reply',{data:[{}]},true);
    trace.reply('login.reply',{data:[{customer_group_id:12345}]},true);
    trace.identity('login.mapped',{crm_party_code:'example',customer_group:'Customer'});
    trace.identity('challenge.verified',{crm_party_code:'example',customer_group:'Retailer'});
    trace.identity('session.read',{crm_party_code:'example',customer_group:'Retailer',cust_type:'Customer'});
    assert.deepEqual(logs[0].record,[]);
    assert.equal(logs[1].record[0].state,'unmapped-number');
    assert.deepEqual(logs.slice(2).map(l => l.resolved),['individual','business','unknown']);
});

for (const [mode,flag] of [['production','1'],['development','0']]) {
    test('no trace in ' + mode + ' with AUTH_DEBUG=' + flag, t => {
        const logs = capture(t,mode,flag);
        const trace = authTrace('login');
        trace.step('start');
        trace.registration('individual',{});
        trace.reply('login.reply',{},false);
        trace.identity('session.read',null);
        assert.deepEqual(logs,[]);
    });
}
