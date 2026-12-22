import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { certificateDirectory, studioDocument } from '../../src/components/certificateDraft.ts';

const template = readFileSync(new URL('../../src/components/certificateStudio.html', import.meta.url), 'utf8');
const name = "Market $& </script><script>unexpected()</script>";
const agency = { name, contactPhone: '000', adminEmail: 'excluded-admin' };
const venues = [
  { agencyId: 'active', name, address: 'Example', ownerEmail: 'excluded-owner' },
  { agencyId: 'other', name: 'excluded-venue' },
  { name: 'excluded-unknown' },
];
const html = studioDocument(template, 'active', agency, 'EX', venues);
assert.doesNotMatch(html, /excluded-|__SHUTFEY_CONTEXT__|<script>unexpected/);
const data = html.match(/<script[^>]*id="context"[^>]*>(.*?)<\/script>/s);
assert.ok(data);
assert.deepEqual(JSON.parse(data[1]), {
  agencyId: 'active', name, code: 'EX', phone: '000', venues: [{ name, address: 'Example', group: 'Shutfey venues' }], warnings: [],
});
assert.throws(() => studioDocument(template, '', agency, '', venues));
assert.throws(() => studioDocument('', 'active', agency, '', venues));
console.log('Certificate draft context passed');

const directory = await certificateDirectory(async path => Response.json(path === '/api/factories' ? {
  companies: [
    { name: 'Mill', address: '1 Road', companyFee: 'excluded-price' },
    { name: 'Mill', address: '2 Road' },
    { name: 'excluded-archived', archived: true },
    { name: 'excluded-pending', removalPending: true },
    { name: 'excluded-other', agencyId: 'other' },
  ],
} : { places: [{ name: 'Cafe', address: 'Town', source: 'connected', email: 'excluded-mail' }] }), 'active');
const merged = studioDocument(template, 'active', agency, 'EX', [
  ...venues, { name: ' mill ', address: '1 road', agencyId: 'active' },
], directory);
assert.doesNotMatch(merged, /excluded-/);
const choices = JSON.parse(merged.match(/<script[^>]*id="context"[^>]*>(.*?)<\/script>/s)[1]).venues;
assert.deepEqual(choices.map(v => v.name), ['Mill','Mill','Cafe',name]);
const partial = await certificateDirectory(async path => {
  if (path === '/api/factories') throw Error('offline');
  return Response.json({ places: [{ name: 'Cafe' }] });
}, 'active');
assert.equal(partial.places.length, 1);
assert.equal(partial.warnings.length, 1);
const wrong = await certificateDirectory(async () => Response.json({ agencyId: 'other', companies: [{name:'Other'}], places: [{name:'Other'}] }), 'active');
assert.equal(wrong.places.length, 0);
console.log('Certificate directory tests passed');
