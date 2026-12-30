import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { certificateDirectory, certificateProducts, studioDocument } from '../../src/components/certificateDraft.ts';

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

const imported = [
  ['The Corner Market', '10 State St, Town'],
  ["Pat's Cafe", '15 River Rd, Town'],
  ['CAMPUS', '20 College Ave, Town'],
  ['Bakery', '1 North St'],
  ['Bakery', '2 South St'],
].map(([name,address]) => ({name, address, group: 'Food service'}));
const local = [
  ['Corner Market', 'Region'],
  ['Pat’s Cafe', ''],
  ['Campus - Dining', 'Operations, 20 College Avenue, Town'],
  ['Campus - Annex', '21 College Ave, Town'],
  ['Campus Books', '20 College Ave, Town'],
  ['Bakery', ''],
  ['Bakery', '3 East St'],
  ['New Shop', ''],
].map(([name,address]) => ({name, address, agencyId: 'active'}));
const result = JSON.parse(studioDocument('__SHUTFEY_CONTEXT__', 'active', agency, 'EX', local,
  {places: imported, warnings: []})).venues;
assert.deepEqual(result.slice(0, imported.length), imported);
assert.deepEqual(result.slice(imported.length).map(p => p.name),
  ['Campus - Annex', 'Campus Books', 'Bakery', 'Bakery', 'New Shop']);

const linked = await certificateDirectory(async path => Response.json(path === '/api/factories' ? {
  companies: [{ id: 'private/a', name: 'Mill', address: '1 Road' }],
} : { places: [{ id: 'private/b', source: 'manual', name: 'Cafe' }] }), 'active');
const embedded = studioDocument('__SHUTFEY_CONTEXT__', 'active', agency, 'EX', [], linked);
assert.doesNotMatch(embedded, /private/);
assert.equal(JSON.parse(embedded).venues[0].sourceIndex, 0);
assert.equal(JSON.parse(embedded).venues[1].sourceIndex, undefined);
const payload = {
  company: { name: 'Mill', address: '1 Road' }, status: 'stale',
  ingredients: [{ name: 'Private' }],
  products: [
    { id: 'private', name: 'Pie', code: '012', statusRaw: 'Pareve', symbolRequired: true },
    { name: 'Cake', dpm: 'dairy_equipment', symbolRequired: false },
    { name: 'Roll' },
  ],
};
const mapped = await certificateProducts(async (path, init) => {
  assert.equal(path, '/api/sources/companies/private%2Fa/items');
  assert.equal(init.cache, 'no-store');
  return Response.json(payload);
}, linked, 0);
assert.deepEqual(mapped, { stale: true, products: [
  { name: 'Pie', code: '012', status: 'Pareve', mark: 'Symbol required', uid: '' },
  { name: 'Cake', code: '', status: 'DE', mark: 'No symbol required', uid: '' },
  { name: 'Roll', code: '', status: '', mark: '', uid: '' },
] });
await assert.rejects(certificateProducts(async () => Response.json(payload), linked, 1));
await assert.rejects(certificateProducts(async () => Response.json({...payload, company:{name:'Wrong'}}), linked, 0));
await assert.rejects(certificateProducts(async () => new Response(null, {status:403}), linked, 0));
assert.match((await certificateProducts(async () => Response.json({...payload, connectedLists:{products:false}}), linked, 0)).error, /Connect/);
console.log('Certificate product imports passed');
