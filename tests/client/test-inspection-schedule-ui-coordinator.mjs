import assert from 'node:assert/strict';
import { FactoryItemsCatalog } from '../../src/components/FactoryItemsCatalog.tsx';
import { mount } from './lib/mini-render.mjs';
import { FactoriesScreen, CompanyItemsSheet } from '../../src/components/FactoriesScreen.tsx';
import { FactoryVisitScreen } from '../../src/components/FactoryVisitScreen.tsx';
import { VisitScheduleEditor } from '../../src/components/VisitScheduleEditor.tsx';
import { InspectionReportsInbox } from '../../src/components/InspectionReportsInbox.tsx';
import { overdueDaysText } from '../../src/lib/visitSchedule.ts';

function catalogProps(node) {
  if (Array.isArray(node)) return node.map(catalogProps).find(Boolean);
  if (node?.type === FactoryItemsCatalog) return node.props;
  return node?.props && catalogProps(node.props.children);
}
const openCatalog = sheet => mount(FactoryItemsCatalog, catalogProps(sheet.tree())).render();

globalThis.document = { activeElement: null, addEventListener() {}, removeEventListener() {} };
globalThis.window = new EventTarget();
globalThis.localStorage = { length: 0, key() { return null; }, getItem() { return null; } };
const company = { id: 'company/a', name: '  Test Company שם  ', brand: ' Test Brand ', plant: ' Test Plant ', ingredientCount: 1, productCount: 1 };
const row = { ...company, schedule: { kind: 'every', n: 1, unit: 'week', start: '2026-11-01' }, nextDue: '2026-11-10', status: 'overdue', overdueDays: 1, lastVisit: null, mashgiachIds: [], coordinatorIds: ['coordinator'], mute: null };
const item = { id: 'i', name: ' Test Ingredient ', agency: '', dpm: null, group1: true, group1Source: 'admin' };
const calls = [];
let days = 1;
globalThis.fetch = async (url, options = {}) => {
  calls.push([url, options.method || 'GET']);
  assert.ok(!url.startsWith('/api/factories') && !url.startsWith('/api/sources/'), `Coordinator called an admin endpoint: ${url}`);
  if (url.startsWith('/api/inspections/reports?')) return Response.json({ reports: [] });
  if (url === '/api/inspections/schedule') return new Response(JSON.stringify({ today: '2026-11-11', timeZone: 'UTC', settings: { countFrom: 'planned', mashgichimSeeAll: true }, companies: [{ ...row, overdueDays: days }, { ...row, id: 'not-in-list', name: 'Test Excluded Company' }], people: { mashgichim: [], coordinators: [] } }));
  if (url === '/api/visits/factories') return new Response(JSON.stringify({ group1Label: ' Test Priority Group ', companies: [{ ...company, assigned: true, nextDue: row.nextDue, status: row.status, overdueDays: days }] }));
  if (url === '/api/visits/factories/company%2Fa') return new Response(JSON.stringify({ company, ingredients: [item], products: [{ ...item, id: 'p', name: ' Test Product ' }] }));
  throw new Error(`Unexpected request: ${url}`);
};
const props = { isOpen: true, role: 'coordinator', timeZone: 'UTC', onClose() {} };
const screen = mount(FactoriesScreen, props); await screen.render();
assert.deepEqual(calls, [['/api/inspections/schedule', 'GET'], ['/api/inspections/reports?limit=3&more=1', 'GET'], ['/api/visits/factories', 'GET']]);
assert.equal(screen.find(e => e.type === 'h3' && e.props.dir === 'auto')[0].props.children, company.name);
assert.equal(screen.find(e => e.type === 'p' && e.props.dir === 'auto')[0].props.children, `${company.brand} · ${company.plant}`);
assert.doesNotMatch(screen.text(), /Test Excluded Company|Connect|Refresh now|Settings|Visit schedule settings/);
assert.match(screen.text(), /Showing the companies assigned to you\./);
assert.match(screen.text(), /Overdue 1d.*Last visit None yet/);
await screen.click('Ingredients & Products');
const sheetProps = screen.tree().props.children.find(e => e?.type === CompanyItemsSheet).props;
assert.equal(sheetProps.isAdmin, false);
assert.equal(sheetProps.group1Label, ' Test Priority Group ');
const sheet = mount(CompanyItemsSheet, sheetProps); await sheet.render();
assert.deepEqual(calls.at(-1), ['/api/visits/factories/company%2Fa', 'GET']);
assert.equal((await openCatalog(sheet)).find(e => e.type === 'span' && e.props.children === item.name).length, 1);
assert.match((await openCatalog(sheet)).text(), /Test Priority Group : Yes/);
assert.doesNotMatch(sheet.html(), /Test Product/);
await sheet.click('Products (1)');
assert.match(sheet.html(), /Test Product/);
assert.doesNotMatch(sheet.text(), /Group 1|Use source value/);
assert.deepEqual(sheet.find(e => e.type === 'button' && e.props.role !== 'tab').map(e => e.props['aria-label']), ['Close']);
await screen.click(e => e.props['aria-label'] ?.startsWith('More actions for '));
await screen.click('Set visit schedule');
const editorProps = screen.tree().props.children.find(e => e?.type === VisitScheduleEditor).props;
assert.equal(editorProps.isAdmin, false);
const editor = mount(VisitScheduleEditor, editorProps); await editor.render();
assert.doesNotMatch(editor.text(), /Who's responsible/); assert.match(editor.text(), /How often/); assert.equal(editor.find(e => e.type === 'legend' && e.props.children === 'Alerts').length, 1);
await screen.click(e => e.props.role === 'tab' && e.props.id.endsWith('reports-tab'));
await screen.click('View all reports'); assert.equal(screen.tree().props.children.filter(e => e?.type === InspectionReportsInbox).length, 1);
assert.ok(calls.every(([, method]) => method === 'GET'));

for (const [count, text] of [[0, 'due today'], [1, '1 day'], [5, '5 days']]) {
  assert.equal(overdueDaysText(count), text);
  days = count;
  const factories = mount(FactoriesScreen, props); await factories.render();
  assert.ok(factories.text().includes(count ? `Overdue ${count}d` : 'Due today'));
  const visits = mount(FactoryVisitScreen, { userId: 'm', agencyId: 'a', timeZone: 'UTC', onClose() {} }); await visits.render();
  assert.ok(visits.text().includes(count ? `Overdue ${count}d` : 'Due today'));
  assert.doesNotMatch(factories.text() + visits.text(), /1 days/);
}
console.log('coordinator factory endpoints and overdue wording: OK');
