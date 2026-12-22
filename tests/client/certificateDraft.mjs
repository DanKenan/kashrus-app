import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { studioDocument } from '../../src/components/certificateDraft.ts';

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
  agencyId: 'active', name, code: 'EX', phone: '000', venues: [{ name, address: 'Example' }],
});
assert.throws(() => studioDocument(template, '', agency, '', venues));
assert.throws(() => studioDocument('', 'active', agency, '', venues));
console.log('Certificate draft context passed');
