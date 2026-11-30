import assert from 'node:assert/strict';
import { mount } from './lib/mini-render.mjs';
import { SourceCompanyEditor } from '../../src/components/SourceCompanyEditor.tsx';
import { SourcesSheet } from '../../src/components/SourcesSheet.tsx';
import { SourceConnectForm } from '../../src/components/SourceConnectSheet.tsx';
import { CompanyRemovalSheet } from '../../src/components/CompanyInfoSheet.tsx';
import { CompanyScreen } from '../../src/components/CompanyScreen.tsx';
import { FactoriesScreen } from '../../src/components/FactoriesScreen.tsx';
import { sourceStatus } from '../../src/lib/sources.ts';
const originalFetch = globalThis.fetch;
const originalDocument = globalThis.document;
globalThis.document = { activeElement: null, addEventListener() {}, removeEventListener() {} };
const OriginalDate = globalThis.Date;
const originalSetTimeout = globalThis.setTimeout;
const originalClearTimeout = globalThis.clearTimeout;
const timers = new Map();
let timerId = 0;
globalThis.Date = class extends OriginalDate {
  constructor(...args) { super(...(args.length ? args : ['2026-11-11T01:00:00Z'])); }
};
// Keep mini-render's zero-delay settling ticks real; control only polling timers.
globalThis.setTimeout = (fn, delay, ...args) => {
  if (delay !== 3000) return originalSetTimeout(fn, delay, ...args);
  const id = ++timerId; timers.set(id, fn); return id;
};
globalThis.clearTimeout = id => { if (!timers.delete(id)) originalClearTimeout(id); };
async function poll() {
  const [id, fn] = timers.entries().next().value;
  timers.delete(id); await fn();
}
const connected = { sourceType: 'airtable', status: 'ok', refreshedAt: '2026-11-10T09:00:00Z', calls: 6 };
try {
  {
    const methods = [];
    let closed = false, refreshed = false;
    globalThis.fetch = async (_url, options) => {
      methods.push(options.method);
      return options.method === 'PATCH'
        ? Response.json({ error: 'Fee save could not be confirmed. Refresh and review.' }, { status: 409 })
        : Response.json({ ok: true });
    };
    const editor = mount(SourceCompanyEditor, { company: { id: 'a', name: 'Bakery', companyFee: 100 },
      source: 'Google Sheets', sheetMapping: { name: 'Name', address: 'Address', companyFee: 'Fee' }, onSaved() { refreshed = true; }, onClose() { closed = true; } });
    await editor.render();
    await editor.type('', 'New bakery');
    await editor.submit();
    assert.match(editor.text(), /could not be confirmed/);
    assert.equal(closed, false);
    await editor.submit();
    assert.deepEqual(methods, ['PATCH']);
    await editor.click('Refresh for review');
    assert.deepEqual(methods, ['PATCH','POST']);
    assert.ok(closed && refreshed);
  }
  {
    const retention = "You can't undo this in Shutfey. After Shutfey confirms the company was removed, its past visit reports and payment history are kept for three calendar months, then permanently removed.";
    globalThis.fetch = async () => Response.json({ mode: 'direct', present: true, name: 'Bakery', blockers: [] });
    const removal = mount(CompanyRemovalSheet, { company: { id: 'a', name: 'Bakery' }, source: 'test-scope',
      sourceName: 'Airtable', onClose() {}, onChanged() {}, onPending() {} });
    await removal.render();
    assert.ok(removal.text().includes(retention));
    removal.find(element => element.type === 'input' && element.props.type === 'radio')[1].props.onChange();
    await removal.render();
    await removal.click('Continue');
    assert.ok(removal.text().includes(retention));
  }
  assert.equal(sourceStatus({ sourceType: null }, 'America/Chicago'), 'Not connected');
  assert.equal(sourceStatus(connected, 'America/Chicago'), 'Connected to Airtable · updated 3:00 AM · 6 calls');
  assert.equal(sourceStatus({ ...connected, status: 'never', refreshedAt: null }, 'UTC'), 'Connected to Airtable · reading your database…');
  assert.equal(sourceStatus(connected, 'UTC'), 'Connected to Airtable · updated Nov 10, 2026, 9:00 AM · 6 calls');
  assert.match(sourceStatus({ ...connected, refreshedAt: '2026-11-10T05:00:00Z' }, 'America/Chicago'), /updated Nov 9, 2026, 11:00 PM/);
  assert.match(sourceStatus({ ...connected, status: 'stale' }, 'UTC'), /Out of date/);
  assert.equal(sourceStatus({ ...connected, status: 'error', error: 'Offline' }, 'UTC'), "Couldn't reach Airtable: Offline");
  assert.match(sourceStatus({ ...connected, status: 'backup', error: 'Offline', backupTakenAt: '2026-11-10T09:00:00Z' }, 'America/Chicago'), /Couldn't reach Airtable: Offline · showing the copy saved Nov 10, 2026, 3:00 AM/);
  for (const missing of [404, 200]) {
    globalThis.fetch = async () => new Response(JSON.stringify({ sourceType: null }), { status: missing });
    const screen = mount(FactoriesScreen, { isOpen: true, onClose() {}, timeZone: 'UTC' }); await screen.render();
    assert.match(screen.text(), /Connect your database to see your factories here\./);
    await screen.click('Settings');
    assert.match(screen.text(), /Not connected/);
    assert.equal(screen.find(e => e.type === 'button' && e.props.className.includes('bg-gold-deep')).length, 1);
    assert.equal(screen.find(e => e.props['aria-label'] === 'Close').length, 1);
  }
  for (const state of [connected, { ...connected, status: 'never', refreshedAt: null }, { ...connected, status: 'stale' }, { ...connected, status: 'error', error: 'Offline' }, { ...connected, status: 'backup', error: 'Offline', backupTakenAt: '2026-11-10T09:00:00Z' }]) {
    globalThis.fetch = async url => new Response(JSON.stringify(url.endsWith('/connection') ? state : { status: state, companies: [] }));
    const screen = mount(FactoriesScreen, { isOpen: true, onClose() {}, timeZone: 'America/Chicago' }); await screen.render();
    await screen.click('Settings');
    assert.ok(screen.text().includes(sourceStatus(state, 'America/Chicago')));
    await screen.render({ isOpen: false });
    for (const fn of timers.values()) await fn();
    timers.clear();
  }
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push([url, options.method || 'GET']);
    if (url.startsWith('/api/inspections/reports?')) return Response.json({ reports: [] });
    if (url === '/api/inspections/schedule') return new Response(JSON.stringify({
      today: '2026-11-10', timeZone: 'America/Chicago',
      settings: { countFrom: 'last_visit', mashgichimSeeAll: true },
      people: { mashgichim: [], coordinators: [] },
      companies: [
        { id: 'a', name: 'Alpha מפעל with a long name', brand: 'Brand', plant: 'Plant', schedule: { kind: 'every', n: 8, unit: 'day', start: '2026-11-02' }, lastVisit: { at: '2026-11-03T01:00:00Z', reportId: 'report-a', mashgiachName: 'Test Inspector' }, nextDue: '2026-11-10', status: 'overdue', overdueDays: 0, mashgiachIds: [], coordinatorIds: [], mute: null },
        { id: 'z', name: 'Zebra', schedule: null, lastVisit: null, nextDue: null, status: 'none', overdueDays: 0, mashgiachIds: [], coordinatorIds: [], mute: null },
      ],
    }));
    if (url === '/api/sources/refresh') return new Response(JSON.stringify({ error: 'Please wait before refreshing again.' }), { status: 429 });
    return new Response(JSON.stringify(url === '/api/sources/connection' ? connected : { status: connected, companies: [
      { id: 'z', name: 'Zebra', ingredientCount: 0, productCount: 0 },
      { id: 'a', name: 'Alpha מפעל with a long name', brand: 'Brand', plant: 'Plant', ingredientCount: 42, productCount: 18 },
    ] }));
  };
  const screen = mount(FactoriesScreen, { isOpen: true, onClose() {}, timeZone: 'America/Chicago' }); await screen.render();
  await screen.click('Settings');
  assert.match(screen.text(), /Connected to Airtable · updated 3:00 AM · 6 calls/);
  await screen.render({ timeZone: 'UTC' });
  assert.match(screen.text(), /Connected to Airtable · updated Nov 10, 2026, 9:00 AM · 6 calls/);
  await screen.render({ timeZone: 'America/Chicago' });
  await screen.click(e => e.props.role === 'tab' && /^.*companies-tab$/.test(e.props.id));
  assert.ok(screen.text().indexOf('Alpha') < screen.text().indexOf('Zebra'));
  assert.match(screen.text(), /Brand · Plant 42 ingredients · 18 products/);
  assert.match(screen.text(), /Due today.*Last visit Nov 2 · Test Inspector.*No schedule.*Last visit None yet/);
  assert.ok(screen.find(e => e.props.title === 'Due Nov 10').length);
  await screen.click('Settings');
  await screen.click('Refresh company data');
  assert.equal(calls.filter(([url, method]) => url === '/api/sources/refresh' && method === 'POST').length, 1);
  assert.match(screen.text(), /Please wait before refreshing again\./);
  assert.equal(screen.find(e => e.props.role === 'alert').length, 1);
  await screen.render({ isOpen: false }); assert.equal(screen.text(), '');
  for (const stop of ['ready', 'closed', 'limit']) {
    timers.clear();
    const requests = [];
    let status = 'never';
    globalThis.fetch = async (url, options = {}) => {
      // Keep these polling counts focused on source requests.
      if (url.startsWith('/api/inspections/reports?')) return Response.json({ reports: [] });
    if (url === '/api/inspections/schedule') return new Response(JSON.stringify({
        today: '2026-11-10', timeZone: 'America/Chicago',
        settings: { countFrom: 'last_visit', mashgichimSeeAll: true },
        companies: [], people: { mashgichim: [], coordinators: [] },
      }));
      requests.push([url, options.method || 'GET']);
      return new Response(JSON.stringify(url.endsWith('/connection') ? { ...connected, status } : {
        status: { ...connected, status }, companies: status === 'ok' ? [{ id: 'ready', name: 'Ready factory', ingredientCount: 1, productCount: 2 }] : [],
      }));
    };
    const waiting = mount(FactoriesScreen, { isOpen: true, onClose() {}, timeZone: 'America/Chicago' }); await waiting.render();
    await waiting.click('Settings');
    assert.match(waiting.text(), /Connected to Airtable · reading your database…/);
    assert.doesNotMatch(waiting.text(), /0 calls/);
    assert.equal(requests.length, 2);
    assert.equal(timers.size, 1);
    if (stop === 'closed') {
      await waiting.render({ isOpen: false });
      await poll(); // mini-render omits effect cleanup: also verify the generation guard.
      assert.equal(requests.length, 2);
    } else if (stop === 'ready') {
      await poll(); await waiting.render();
      assert.equal(timers.size, 1);
      status = 'ok';
      await poll(); await waiting.render();
      assert.match(waiting.text(), /updated 3:00 AM · 6 calls/);
      await waiting.click(e => e.props.role === 'tab' && e.props.id.endsWith('companies-tab'));
      assert.match(waiting.text(), /Ready factory/);
      assert.equal(requests.length, 4);
    } else {
      for (let i = 0; i < 10; i++) { await poll(); await waiting.render(); }
      assert.equal(requests.filter(([url]) => url === '/api/factories').length, 11);
    }
    assert.equal(timers.size, 0);
    assert.ok(requests.every(([, method]) => method === 'GET'));
  }
  for (const [sourceType, name] of Object.entries({ airtable: 'Airtable', google_sheets: 'Google Sheets', excel: 'Excel', supabase: 'Supabase' })) {
    for (const status of ['never', 'ok', 'stale', 'error', 'backup']) {
      const state = { ...connected, sourceType, status, ...(status === 'error' || status === 'backup' ? { error: 'Offline' } : {}) };
      const text = sourceStatus(state, 'America/Chicago');
      assert.ok(text.includes(name));
      assert.equal(sourceStatus({ ...state, backupSaveError: true }, 'America/Chicago'), `${text} · backup copy not saved yet`);
      globalThis.fetch = async url => new Response(JSON.stringify(url.endsWith('/connection') ? state : { status: { ...state, backupSaveError: true }, companies: [] }));
      const named = mount(FactoriesScreen, { isOpen: true, onClose() {}, timeZone: 'America/Chicago' }); await named.render();
      await named.click('Settings');
      assert.ok(named.text().includes(`${text} · backup copy not saved yet`));
      await named.render({ isOpen: false });
      for (const fn of timers.values()) await fn();
      timers.clear();
    }
  }
  for (const enabled of [false, true]) {
    const connection = { ...connected, sourceType: 'google_sheets', access: 'readwrite', sheetsFeeEditing: enabled };
    globalThis.fetch = async url => Response.json(url.endsWith('/connection') ? connection :
      { status: connection, companies: [{ id: 'a', name: 'Bakery', companyFee: 100 }] });
    const screen = mount(FactoriesScreen, { isOpen: true, role: 'admin', onClose() {}, timeZone: 'UTC' });
    await screen.render();
    const companyButton = screen.buttons().find(b => b.label === 'Details ›');
    assert.match(companyButton.el.props.className, /\bmin-h-11\b/);
    assert.ok(screen.buttons().every(b => !['Edit company', 'Fees', 'Company info'].includes(b.label)));
    assert.ok(screen.buttons().some(b => b.label === 'Add company'));
    await screen.click('Details ›');
    const workspace = screen.tree().props.children.find(child => child?.type === CompanyScreen);
    assert.equal(workspace.props.company.name, 'Bakery');
    assert.equal(workspace.props.connection.sheetsFeeEditing, enabled);
  }
  let baseId = 'appOld';
  let status = 'ok';
  const savedMapping = { companies: { table: 'Companies', name: 'Name' }, ingredients: { table: 'Ingredients', name: 'Name', companyLink: 'Company' }, products: { table: 'Products', name: 'Name', companyLink: 'Company' }, group1Values: ['Group 1'] };
  globalThis.fetch = async (url, options = {}) => {
    if (options.method === 'PUT') { baseId = JSON.parse(options.body).baseId; status = 'never'; return new Response(JSON.stringify({ ok: true })); }
    const state = { ...connected, baseId, status, mapping: savedMapping };
    return new Response(JSON.stringify(url.endsWith('/connection') ? state : { status: state, companies: [
      { id: 'old', name: 'Old factory', ingredientCount: 1, productCount: 2 },
    ] }));
  };
  const changed = mount(FactoriesScreen, { isOpen: true, onClose() {}, timeZone: 'America/Chicago' }); await changed.render();
  assert.match(changed.text(), /Old factory/);
  await changed.click('Settings');
  await changed.click('Source settings');
  const sheet = changed.tree().props.children.map(child => child?.props?.children).find(child => child?.type === SourcesSheet);
  const edit = mount(SourceConnectForm, sheet.props); await edit.render();
  await edit.type('app…', 'appNew'); await edit.submit();
  assert.equal(baseId, 'appNew');
  await changed.render();
  assert.match(changed.text(), /reading your database…/);
  await changed.click(e => e.props.role === 'tab' && e.props.id.endsWith('companies-tab'));
  assert.doesNotMatch(changed.text(), /Old factory/);
  await poll(); await changed.render();
  assert.doesNotMatch(changed.text(), /Old factory/);
  assert.equal(timers.size, 1);
  await changed.render({ isOpen: false });
  await poll();
  console.log('factories screen: OK');
} finally {
  globalThis.fetch = originalFetch;
  globalThis.document = originalDocument;
  globalThis.Date = OriginalDate;
  globalThis.setTimeout = originalSetTimeout;
  globalThis.clearTimeout = originalClearTimeout;
}
