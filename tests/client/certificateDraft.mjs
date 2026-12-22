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

// "Below signatures" placement (Dec 22, 2026): portrait positions, anchors,
// and side-rail index math must stay in lockstep.
const positionsBlock = template.match(/function positions\(\) \{\s*return portrait\(\)\s*\? \[([\s\S]*?)\]\s*: \[([^\]]*)\];/);
assert.ok(positionsBlock, 'positions() not found');
const quoted = s => [...s.matchAll(/'([^']+)'/g)].map(m => m[1]);
const portraitPositions = quoted(positionsBlock[1]);
assert.deepEqual(portraitPositions, [
  'Above agency', 'Below agency', 'Below title', 'Below address',
  'Below statuses', 'Above expiration', 'Above signatures',
  'Below signatures', 'Footer', 'Left column', 'Right column',
]);
assert.deepEqual(quoted(positionsBlock[2]),
  ['Above title', 'Below address', 'Above products', 'Below products', 'Footer'],
  'list positions unchanged');
const anchorsBlock = template.match(/const anchors = post\s*\? \[([^\]]*)\]/);
assert.ok(anchorsBlock, 'portrait anchors not found');
const portraitAnchors = quoted(anchorsBlock[1]);
assert.deepEqual(portraitAnchors,
  ['.draft', '.iss', '.inside>.eyebrow', '.loc', '.states', '.scope', '.validity', '.signs', '.contact']);
const rail = template.match(/if \(post && idx >= (\d+)\) \{\s*const side = idx === (\d+) \? 'left' : 'right';/);
assert.ok(rail, 'side-rail check not found');
assert.equal(Number(rail[1]), portraitPositions.indexOf('Left column'));
assert.equal(Number(rail[2]), portraitPositions.indexOf('Left column'));
// Simulate layout() insertion against the portrait element order.
const page = ['.draft', '.iss', '.inside>.eyebrow', '.loc', '.states', '.scope',
  '.validity', '.signs', '.board', '.contact'];
const place = name => {
  const idx = portraitPositions.indexOf(name);
  assert.ok(idx >= 0, name);
  if (idx >= Number(rail[1])) return idx === Number(rail[2]) ? 'rail.left' : 'rail.right';
  let pos = idx;
  while (pos && !page.includes(portraitAnchors[pos])) pos--;
  const order = [...page];
  order.splice(order.indexOf(portraitAnchors[pos]) + 1, 0, name);
  return order;
};
const below = place('Below signatures');
assert.ok(below.indexOf('.signs') < below.indexOf('Below signatures'), 'below the signature lines');
assert.ok(below.indexOf('Below signatures') < below.indexOf('.contact'), 'before the contact footer');
const above = place('Above signatures');
assert.ok(above.indexOf('.validity') < above.indexOf('Above signatures'));
assert.ok(above.indexOf('Above signatures') < above.indexOf('.signs'), 'above signatures unchanged');
const footer = place('Footer');
assert.ok(footer.indexOf('.contact') < footer.indexOf('Footer'), 'footer unchanged');
assert.equal(place('Left column'), 'rail.left');
assert.equal(place('Right column'), 'rail.right');
console.log('Below signatures placement tests passed');
