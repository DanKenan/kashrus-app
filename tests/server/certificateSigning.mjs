// Run with node --import tsx tests/server/certificateSigning.mjs
import assert from 'node:assert/strict';
import express from 'express';
import { installSigning } from '../../src/server/certificateSigning.ts';

const data = new Map();
const collection = {
  doc: (id) => ({
    id,
    create: (value) => data.set(id, structuredClone(value)),
  }),
};
const db = {
  collection: () => collection,
  runTransaction: (fn) =>
    fn({
      get: (ref) => ({ data: () => structuredClone(data.get(ref.id)) }),
      delete: (ref) => data.delete(ref.id),
      update: (ref, value) =>
        Object.assign(data.get(ref.id), structuredClone(value)),
    }),
};
const app = express();
app.use(express.json());
let owner = 'owner',
  agency = 'agency';
installSigning(app, {
  admin: () => ({ owner, agency }),
  trusted: () => true,
  limited: () => false,
  database: () => db,
});
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
try {
  const send = (body, guest = false) =>
    fetch(
      'http://127.0.0.1:' +
        server.address().port +
        '/api/certificates/signing' +
        (guest ? '/guest' : ''),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
  const image = Buffer.concat([
    Buffer.from([255, 216, 255]),
    Buffer.alloc(700),
    Buffer.from([255, 217]),
  ]).toString('base64');
  const slots = [
    { name: 'First', x: 60, y: 800, width: 260 },
    { name: 'Second', x: 420, y: 800, width: 260 },
  ];
  const { id } = await (
    await send({ action: 'create', title: 'Sample', slots, image })
  ).json();
  assert.ok(data.has(id));
  const invite = async () => {
    const r = await (await send({ action: 'invite', id, slot: 0 })).json();
    return { id, slot: 0, code: r.pin, secret: r.key };
  };
  const check = async (body, status, guest = false) =>
    assert.equal((await send(body, guest)).status, status);
  const proof = await invite();
  await check({ ...proof, action: 'preview' }, 200, true);
  await check({ ...proof, action: 'pdf' }, 403, true);
  await check({ ...proof, action: 'preview', slot: 1 }, 403, true);
  await check({ id, action: 'revoke', slot: 0 }, 200);
  await check({ ...proof, action: 'preview' }, 403, true);
  const locked = await invite();
  for (let i = 0; i < 5; i++)
    await check({ ...locked, code: '000000', action: 'preview' }, 403, true);
  await check({ ...locked, action: 'preview' }, 403, true);
  const expired = await invite();
  data.get(id).slots[0].expires = Date.now() - 1;
  await check({ ...expired, action: 'preview' }, 403, true);
  const active = await invite();
  const ink = [[20, 40, 100, 80, 20, 30]];
  const sign = { ...active, action: 'accept', consent: true, ink };
  await check({ ...sign, consent: false }, 400, true);
  await check({ ...sign, ink: [[0, 1, 601, 90]] }, 400, true);
  await check(sign, 200, true);
  assert.deepEqual(data.get(id).slots[0].ink, ink.map(points => ({points})));
  await check(sign, 409, true);
  await check({ id, action: 'pdf' }, 409);
  await check({ action: 'accept', slot: 1, id, consent: true, ink }, 200);
  const view = await (await send({ id, action: 'view' })).json();
  assert.ok(view.slots.every((s) => s.signedAt && !s.ink && !s.proof));
  const pdf = await send({ id, action: 'pdf' });
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.match(await pdf.text(), /^%PDF[\s\S]*MediaBox \[0 0 612 792\]/);
  const wide = {
    action: 'create', title: 'Landscape', landscape: true, image,
    slots: [{ name: 'Right signer', x: 710, y: 720, width: 300 }],
  };
  await check({ ...wide, landscape: false }, 400);
  await check({ ...wide, slots: [{ ...wide.slots[0], y: 820 }] }, 400);
  const page = await (await send(wide)).json();
  await check({ action: 'accept', slot: 0, id: page.id, consent: true, ink }, 200);
  const landscape = await (await send({ id: page.id, action: 'pdf' })).text();
  assert.match(landscape, /MediaBox \[0 0 792 612\]/);
  assert.match(landscape, /Width 3168 \/Height 2448/);
  owner = 'different';
  await check({ id, action: 'pdf' }, 403);
  owner = 'owner';
  agency = 'another';
  await check({ id, action: 'delete' }, 403);
  agency = 'agency';
  await check({ id, action: 'delete' }, 200);
  await check({ id, action: 'pdf' }, 403);
  console.log('Signature lifecycle and scope passed');
} finally {
  server.close();
}
