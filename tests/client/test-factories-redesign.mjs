import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import React from 'react';
import { mount } from './lib/mini-render.mjs';
import { FactoriesScreen } from '../../src/components/FactoriesScreen.tsx';
import { FactoryItemsCatalog } from '../../src/components/FactoryItemsCatalog.tsx';
import { FactoryVisitScreen } from '../../src/components/FactoryVisitScreen.tsx';
import { draftKey, newDraft, readOutbox, saveDraft, setMark, visitScope } from '../../src/lib/inspectionVisit.ts';

const names = ['Valley Kitchen', 'Hill Bakery', 'Cedar Mills', 'Oak Grove Dairy'];
const companies = names.map((name, index) => ({
  id: String(index), name, brand: index === 0 ? names[3] : '', plant: index === 1 ? names[2] : '',
  address: index === 2 ? names[0] : '', archived: index === 3, ingredientCount: 1, productCount: 1,
}));
const today = '2026-11-30';
const schedule = {
  today, timeZone: 'UTC', settings: { countFrom: 'planned', mashgichimSeeAll: true },
  people: { mashgichim: [], coordinators: [] },
  companies: [
    { ...companies[0], status: 'ok', nextDue: '2026-12-03' },
    { ...companies[1], status: 'overdue', nextDue: '2026-11-24', overdueDays: 6 },
    { ...companies[2], status: 'none', nextDue: null },
  ],
};
const props = { isOpen: true, timeZone: 'UTC', onClose() {} };
globalThis.document = { activeElement: null, addEventListener() {}, removeEventListener() {} };
globalThis.window = new EventTarget();
window.location = { search: '' };
const values = new Map();
globalThis.localStorage = {
  get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
  getItem: key => values.get(key) ?? null, removeItem: key => values.delete(key),
  setItem: (key, value) => values.set(key, value),
};
const report = {
  id: 'report-1', companyId: companies[0].id, companyName: names[0], mashgiachName: 'Eli',
  startedAt: '2026-11-29T10:00:00Z', status: 'follow_up',
};
const source = { sourceType: 'airtable', status: 'ok', access: 'read' };
let releaseConnection;
const calls = [];
globalThis.fetch = async url => {
  calls.push(url);
  if (url === '/api/sources/connection') return new Promise(resolve => { releaseConnection = resolve; });
  if (url === '/api/factories') return Response.json({ companies });
  if (url === '/api/inspections/schedule') return Response.json(schedule);
  if (url.startsWith('/api/inspections/reports?')) return Response.json({ reports: [report] });
  assert.fail('Unexpected endpoint ' + url);
};
const hub = await mount(FactoriesScreen, props).render();
assert.ok(calls.includes('/api/factories'), 'Factories fetch starts while the connection request is pending');
releaseConnection(Response.json(source));
await hub.render();
const hubTab = key => hub.click(element => element.props.role === 'tab' && element.props.id.endsWith(`-${key}-tab`));
const hubCards = () => hub.find(element => element.type === 'li').map(element => element.key);
assert.deepEqual(hubCards(), ['1', '0', '2']);
assert.match(hub.text(), /Companies 3.*Reports 1.*Settings/);
assert.match(hub.html(), /bg-bad-bg text-bad">Overdue 6d/);
assert.match(hub.html(), /bg-warn-bg text-warn">Due Dec 3/);
assert.match(hub.text(), /Needs follow-up/);
for (const [filter, ids] of [['Overdue (1)', ['1']], ['Due soon (1)', ['0']], ['Archived (1)', ['3']], ['All (3)', ['1', '0', '2']]]) {
  await hub.click(filter);
  assert.deepEqual(hubCards(), ids);
  assert.ok(hub.buttons().find(button => button.label === filter).el.props['aria-pressed']);
}
await hub.type('Search companies', 'VALLEY KITCHEN');
assert.deepEqual(hubCards(), ['0', '2'], 'Address participates in search');
await hub.type('Search companies', 'oak grove dairy');
assert.deepEqual(hubCards(), ['0'], 'Brand participates in search');
await hub.type('Search companies', 'cedar mills');
assert.deepEqual(hubCards(), ['1', '2'], 'Plant participates in search');
await hubTab('reports');
assert.match(hub.text(), /Recent visit reports View all reports/);
assert.match(hub.text(), /Valley Kitchen.*Eli.*Needs follow-up/);
assert.doesNotMatch(hub.html(), /Search companies/);
await hubTab('settings');
assert.match(hub.text(), /Visit scheduling.*Fees and payments.*Connected data/);
assert.equal(calls.filter(url => url === '/api/factories').length, 1);
const hubSource = await readFile(new URL('../../src/components/FactoriesScreen.tsx', import.meta.url), 'utf8');
assert.match(hubSource, /const scheduleById = useMemo\(\(\) => new Map/);
assert.doesNotMatch(hubSource, /scheduleData\??\.companies\.find/);

for (const connection of [{ sourceType: null }, { ...source, status: 'recovering' }]) {
  const originalTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (callback, delay, ...args) => delay === 3000 ? undefined : originalTimeout(callback, delay, ...args);
  try {
    const ignored = await mount(FactoriesScreen, props).render();
    releaseConnection(Response.json(connection));
    await ignored.render();
    assert.doesNotMatch(ignored.text(), /Valley Kitchen|Hill Bakery/);
  } finally {
    globalThis.setTimeout = originalTimeout;
  }
}

const offset = days => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
const items = [
  { id: 'a', name: names[0], dpm: 'pareve', certifyingAgency: 'OU', brand: names[3], code: '0011', expiresOn: offset(7) },
  { id: 'b', name: names[1], statusRaw: 'Chalav', plant: names[2], certifyingAgency: 'OK', expiresOn: offset(80), attachments: [{ id: 'file', filename: names[1] + '.pdf' }] },
  { id: 'c', name: names[2], dpm: 'meat', expiresOn: offset(-1), symbolRequired: true },
];
let edited;
const catalog = await mount(FactoryItemsCatalog, {
  items, label: 'ingredients',
  actions: item => React.createElement('button', { onClick: () => { edited = item.id; } }, 'Edit'),
}).render();
const catalogHtml = () => catalog.html().replaceAll('<!-- -->', '');
for (const [label, tone] of [['Pareve', 'bg-ok-bg text-ok'], ['Chalav', 'bg-info-bg text-info'], ['Meat', 'bg-bad-bg text-bad'], ['OU', 'bg-gold-wash text-gold-ink font-medium']]) {
  assert.ok(catalogHtml().includes(`${tone}">${label}</span>`), label);
}
assert.match(catalogHtml(), /bg-warn-bg text-warn">Expires/);
assert.match(catalogHtml(), /bg-bad-bg text-bad">Expires/);
assert.match(catalogHtml(), /font-mono">0011/);
assert.match(catalogHtml(), /Symbol req\./);
for (const [query, expected] of [['0011', names[0]], ['CHALAV', names[1]], ['oak grove dairy', names[0]], ['OU', names[0]], ['meat', names[2]]]) {
  await catalog.type('Search ingredients', query);
  assert.equal(catalog.find(element => element.type === 'li').length, 1);
  assert.match(catalog.text(), new RegExp(expected));
}
await catalog.type('Search ingredients', 'cedar mills');
assert.equal(catalog.find(element => element.type === 'li').length, 2);
await catalog.type('Search ingredients', '');
for (const [filter, expected] of [['Expiring (2)', [names[0], names[2]]], ['No cert (1)', [names[2]]], ['Certs (1)', [names[1]]]]) {
  await catalog.click(filter);
  assert.equal(catalog.find(element => element.type === 'li').length, expected.length);
  expected.forEach(name => assert.ok(catalog.text().includes(name)));
}
assert.ok(!catalog.buttons().some(button => button.label === 'Edit'));
await catalog.click(element => element.props['aria-label'] === 'Item actions');
await catalog.click('Edit');
assert.equal(edited, 'b');
await catalog.click('Grid');
assert.match(catalogHtml(), /<thead class="sticky top-0 bg-sunken"/);
assert.ok(catalog.buttons().find(button => button.label === 'Grid').el.props['aria-pressed']);
await catalog.click(names[1]);
await catalog.click('Letter (1)');
assert.match(catalog.text(), /Hill Bakery\.pdf/);
await catalog.click('Edit');
assert.equal(edited, 'b');
await catalog.click('Cards');
assert.doesNotMatch(catalogHtml(), /<table/);

const item = (id, name) => ({ id, name, brand: '', code: '', agency: 'OU', certificationRaw: '', statusRaw: '', dpm: 'pareve', group1: false });
const list = {
  company: companies[0], listVersion: 'v1', group1Label: 'Group 1', refreshedAt: '2026-11-30T12:00:00Z',
  ingredients: [item('i', names[2]), item('j', names[3])], products: [item('p', names[1])],
};
const scope = visitScope('Eli', 'Moshe');
const key = draftKey(scope, list.company.id);
let draft = newDraft(list, 'visit-redesign-1', '2026-11-30T13:00:00Z');
draft = setMark(draft, 'ingredient', 'i', { status: 'alert', note: 'Eli', photo: 'data:image/jpeg;base64,YQ==' });
draft = setMark(draft, 'product', 'p', { status: 'checked' });
draft.offList = [{ name: names[0], note: 'Moshe' }];
saveDraft(localStorage, scope, draft);
globalThis.fetch = async url => {
  if (url === '/api/visits/factories') return Response.json({ today, companies: schedule.companies.map(row => ({ ...row, assigned: row.id === '0' })) });
  if (url === '/api/visits/factories/0') return Response.json(list);
  assert.fail('Unexpected endpoint ' + url);
};
const visit = await mount(FactoryVisitScreen, { ...props, userId: 'Eli', agencyId: 'Moshe' }).render();
const visitTab = key => visit.click(element => element.props.role === 'tab' && element.props.id.endsWith(`-${key}-tab`));
assert.match(visit.text(), /Resume draft 2 marked · 1 alert · Saved on this phone/);
assert.ok(visit.text().indexOf(names[0]) < visit.text().indexOf(names[1]));
await visit.click('Overdue (1)');
assert.match(visit.text(), /Overdue 6d/);
assert.doesNotMatch(visit.text(), /Resume draft/);
await visit.click('Assigned (1)');
assert.match(visit.text(), /Resume draft/);
await visit.click('All (3)');
await visit.type('Search factories', 'oak grove dairy');
assert.equal(visit.find(element => element.props['data-visit-factory']).length, 1);
await visit.click(element => element.props['data-visit-factory'] === '0');
assert.match(visit.html(), /sticky top-0.*Ingredients \(2\).*Products \(1\).*Off-list \(1\)/);
assert.match(visit.html(), /aria-valuemax="3" aria-valuenow="2"/);
assert.match(visit.html().replaceAll('<!-- -->', ''), /1 alert · 1 off-list/);
assert.match(visit.html(), /Unchecked \(1\).*Alerts \(1\).*Checked/);
await visitTab('products');
assert.match(visit.html(), /✓ Checked/);
await visitTab('off-list');
assert.match(visit.text(), /Edit item/);
await visit.click('Review & send');
assert.match(visit.html().replaceAll('<!-- -->', ''), /Alerts \(1\).*Alert photo.*Off-list items \(1\).*Checked \(1\) &amp; Not used \(0\).*Show list/);
assert.doesNotMatch(visit.text(), /Hill Bakery/);
await visit.click('Show list');
assert.match(visit.html(), /Hide list.*Hill Bakery/);
await visit.type('report-note', 'Eli');
assert.equal(JSON.parse(localStorage.getItem(key)).note, '');
await visit.click('Edit visit');
assert.equal(JSON.parse(localStorage.getItem(key)).note, 'Eli');
await visit.click('Review & send');
await visit.type('report-note', 'Moshe');
const note = visit.find(element => element.props.name === 'report-note')[0];
note.props.onBlur();
assert.equal(JSON.parse(localStorage.getItem(key)).note, 'Moshe');
await visit.type('report-note', 'Eli');
await new Promise(resolve => setTimeout(resolve, 270));
assert.equal(JSON.parse(localStorage.getItem(key)).note, 'Eli');
await visit.type('report-note', 'Moshe');
await visit.click('Send report');
assert.equal(readOutbox(localStorage, scope)[0].draft.note, 'Moshe');
assert.match(visit.text(), /Saved on this phone — it will be sent automatically/);
console.log('Factories redesign: hub, catalog, visit picker, checklist, review and draft flush passed.');
