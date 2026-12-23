// Run with FIRESTORE_EMULATOR_HOST=127.0.0.1:8989 node --import tsx tests/server/certificateTemplates.mjs
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import express from 'express';
import { templateHandler } from '../../src/server/certificateTemplates.ts';

assert.match(
  process.env.FIRESTORE_EMULATOR_HOST || '',
  /^(localhost|127\.0\.0\.1):\d+$/,
);
const client = initializeApp({ projectId: 'demo-shutfey' });
const db = getFirestore(client);
const app = express();
const agency = randomUUID();
let current = agency;
app.use(express.json({ limit: '8mb' }));
app.post(
  '/',
  templateHandler({
    admin: () => ({ agency: current, owner: 'test' }),
    database: () => db,
    trusted: () => true,
    limited: () => false,
  }),
);
const server = app.listen(0, '127.0.0.1');
try {
  await once(server, 'listening');
  const call = async (action, fields = {}, status = 200) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        mode: 'Display',
        name: 'Retail',
        ...fields,
      }),
    });
    assert.equal(response.status, status);
    return response.json();
  };
  const format = {
    mode: 'Display',
    includeScope: false,
    holder: 'Old venue',
    products: [{}],
    to: '2031-01-01',
    profile: {
      theme: 'Atlantic',
      logo: 'a'.repeat(1400000),
      title: 'Title',
      notice: '',
      contact: 'Office',
      footerAddress: 'Street',
      footerEmail: 'office@example.org',
      footerWebsite: 'example.org',
    },
    display: {
      layout: 'Executive',
      heading: 'Certificate',
      hebrew: '',
      board: 'Board',
      sign1: 'One',
      sign2: 'Two',
      hebDate: 'Yes',
      status: 'Dairy',
    },
    design: { styles: {}, blocks: [], hidden: [], marks: [], images: [] },
  };
  await call('save', { format, version: null });
  const [{ version }] = (await call('list')).items;
  assert.deepEqual((await call('list', { mode: 'Product' })).items, []);
  current = randomUUID();
  assert.deepEqual((await call('list')).items, []);
  await call('load', { version }, 409);
  current = agency;
  const saved = (await call('load', { version })).format;
  assert.deepEqual(saved.profile, format.profile);
  assert.equal(saved.display.status, undefined);
  for (const key of ['holder', 'to', 'products'])
    assert.equal(saved[key], undefined);
  format.profile.logo = '';
  await call('save', { name: 'RETAIL', format, version });
  await call('save', { format, version }, 409);
  await call('delete', { version }, 409);
  const [latest] = (await call('list')).items;
  assert.equal((await call('load', latest)).format.profile.logo, '');
  await call('delete', latest);
  assert.deepEqual((await call('list')).items, []);
  console.log(
    'Certificate template persistence, agency isolation and concurrency passed',
  );
} finally {
  server.close();
  await db.terminate();
  await deleteApp(client);
}
