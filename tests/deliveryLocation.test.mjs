import test from 'node:test';
import assert from 'node:assert/strict';
import { deliveryLocation as locate, vercelCity } from '../src/lib/deliveryLocation.mjs';

const hint = (city, country = 'IN') => vercelCity(new Headers({
    'x-vercel-ip-country': country, 'x-vercel-ip-city': city,
}));

test('profile takes precedence over city hint', () => {
    assert.deepEqual(locate({city:'Noida', pincode:201301}, '', 'Delhi'),
        {city:'Noida', pin:'201301', source:'profile'});
});
test('never mix a saved PIN with an unrelated city', () => {
    assert.equal(locate({pincode:'201301'}, '', 'Mumbai').city, '');
    assert.equal(locate({city:'Noida',pincode:'000000'}, '', 'Delhi').pin, '');
});
test('device preference overrides approximate city for guests', () => {
    assert.deepEqual(locate(null,'New Delhi 110020','Mumbai'),
        {city:'New Delhi',pin:'110020',source:'manual'});
});
test('Vercel gives an approximate city only', () => {
    assert.deepEqual(locate(null, '', hint('New%20Delhi')),
        {city:'New Delhi',pin:'',source:'estimated'});
    assert.equal(hint(encodeURIComponent('दिल्ली')), 'दिल्ली');
});
test('malformed, missing and non-Indian hints are ignored', () => {
    for (const city of [hint('%FF'),hint('unknown'),hint('Paris','FR'),vercelCity(new Headers()),hint('<script>')])
        assert.equal(locate(null, 'Noida 000000', city).source, 'empty');
});
