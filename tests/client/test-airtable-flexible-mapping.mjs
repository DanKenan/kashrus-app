import assert from 'node:assert/strict';
import { FactoryItemsCatalog } from '../../src/components/FactoryItemsCatalog.tsx';
import { mount } from './lib/mini-render.mjs';
import { FlexibleAirtableWizard } from '../../src/components/SourceConnectSheet.tsx';
import { CompanyItemLists, RelationshipEditor } from '../../src/components/CompanyItemLists.tsx';
import { CompanyItemsSheet } from '../../src/components/FactoriesScreen.tsx';
import { pilotMapping, pilotSchema } from '../stage2/airtable-flexible-cases.mjs';

const original = globalThis.fetch;
const originalDocument = globalThis.document;
const calls = [];
const reply = (value, status = 200) => new Response(JSON.stringify(value), { status });
const select = async (form, current, value, index = 0) => {
  const field = form.find(element => element.type === 'select' && element.props.value === current)[index];
  assert.ok(field, 'select control exists');
  field.props.onChange({ target: { value } });
  await form.render();
};
const button = (form, title) => form.buttons().find(candidate => candidate.label === title)?.el;
const connection = { sourceType: 'airtable', baseId: 'appSample', hasKey: true, mapping: pilotMapping };
const path = '/api/sources/companies/recCedar/mapping-items/ingredients';
const wrong = 'This Airtable field has the wrong type for Plant. Choose a different field.';
let blocking = true;
let stale = true;
let saved = 0;
try {
  globalThis.fetch = async (url, options = {}) => {
    calls.push([url, options.method, options.body && JSON.parse(options.body)]);
    if (url.endsWith('/test')) return reply({ ok: true, access: 'readwrite', tables: pilotSchema });
    if (url.endsWith('/preview')) return reply({
      connected: { company: true, ingredient: true, product: true, contact: false },
      issues: [{ entity: 'company', field: 'plant', message: wrong, blocking }], fields: { company: { name: 'Read only', address: 'Ready' } },
      relationships: { ingredient: 'Ready', product: 'Read only' },
      companies: [{ id: 'recCedar', name: 'Cedar Milling', ingredients: ['Rolled oats'], products: ['Seed crackers'] }],
    });
    if (url.endsWith('/connection')) return reply({ status: 'ok' });
    if (url === '/api/food-service') return reply({ places: [], candidates: [] });
    if (url.endsWith('/items')) return reply({ sourceType:'airtable', access:'readwrite', status:'ok', flexibleMapping:true,
      connectedLists:{ingredients:false,products:true,contacts:false}, mappingWrites:{products:true}, ingredients:[], products:[] });
    if (url === path) return reply({ writable:true, items:[{ id:'recRice', name:'Brown rice flour' }], companies:[] });
    if (options.method === 'POST') return stale
      ? reply({error:'This connection changed in Airtable. Reload and review before saving.'}, 409)
      : reply({saved:true});
    return reply({ companyIds:[], baseline:'fresh-baseline', baseId:'appSample', updatedAt:'now' });
  };
  const wizard = mount(FlexibleAirtableWizard, { connection, onSaved() {saved++;}, onClose() {} });
  await wizard.render();
  assert.match(wizard.text(), /Shutfey will read your table names and field types\. Nothing will be changed in Airtable\./);
  await wizard.click('Find your Airtable tables');
  assert.match(wizard.text(), /Contacts are not connected for this agency\./);
  assert.match(wizard.text(), /Ingredients and products can come from the same table if a field identifies each type\./);
  await wizard.click('Continue');
  assert.match(wizard.text(), /Which table stores the connection\?/);
  assert.match(wizard.text(), /Can one item belong to more than one company\?/);
  await wizard.click('Continue');
  assert.ok(wizard.text().includes(wrong));
  assert.match(wizard.text(), /Cedar Milling.*Rolled oats.*Seed crackers/);
  assert.equal(button(wizard, 'Save connection').props.disabled, true);
  blocking = false;
  await wizard.click('Test mapping');
  assert.equal(button(wizard, 'Save connection').props.disabled, false);
  await wizard.click('Save connection');
  assert.match(wizard.text(), /Choose food service places/);
  assert.equal(calls.find(([url, method]) => url.endsWith('/connection') && method === 'PUT')[2].mapping.version, 2);
  await wizard.click('Continue');
  assert.match(wizard.text(), /Review your connection/);
  await wizard.click('Continue');
  assert.match(wizard.text(), /Airtable connection saved\./);

  for (const role of ['admin','coordinator','mashgiach']) {
    const lists = mount(CompanyItemLists, { companyId:'recCedar', role, revision:0, onSaved() {} });
    await lists.render();
    assert.match(lists.text(), /Ingredients are not connected for this agency\./);
    assert.doesNotMatch(lists.text(), /No ingredients listed/);
    assert.equal(!!button(lists, 'Assign to company'), role === 'admin');
  }
  const relationship = mount(RelationshipEditor, { path, companyId:'recCedar', operation:'assign', onSaved() {saved++;}, onClose() {} });
  await relationship.render();
  assert.equal(button(relationship, 'Assign to company').props.disabled, true);
  await select(relationship, '', 'recRice');
  assert.equal(button(relationship, 'Assign to company').props.disabled, false);
  await relationship.click('Assign to company');
  assert.equal(calls.at(-1)[2].baseline, 'fresh-baseline');
  assert.match(relationship.text(), /This connection changed in Airtable\. Reload and review before saving\./);
  assert.equal(button(relationship, 'Assign to company').props.disabled, true);
  const token = calls.at(-1)[2].operationId;
  await relationship.click('Reload and review');
  stale = false;
  await relationship.click('Assign to company');
  assert.equal(calls.at(-1)[2].operation, 'assign');
  assert.notEqual(calls.at(-1)[2].operationId, token);
  assert.equal(saved, 2);

  const companyItemsPath = '/api/sources/companies/recCedar/items';
  const factoryItemsPath = '/api/factories/recCedar/items';
  const visitItemsPath = '/api/visits/factories/recCedar';
  const items = { connectedLists: { ingredients: true, products: false, contacts: false },
    ingredients: [{ id: 'recOats', name: 'Rolled oats' }], products: [] };
  globalThis.fetch = async url => {
    if (url === companyItemsPath) return reply({ ...items, sourceType: 'airtable', access: 'readwrite', status: 'ok', flexibleMapping: true });
    assert.ok([factoryItemsPath, visitItemsPath].includes(url), String(url));
    return reply(items);
  };
  const missingProducts = /Products are not connected for this agency\./;
  const emptyProducts = /No products listed for this company\./;
  const lists = await mount(CompanyItemLists, { companyId: 'recCedar', role: 'admin', revision: 0, onSaved() {} }).render();
  assert.match(lists.text(), missingProducts);
  assert.doesNotMatch(lists.text(), emptyProducts);
  assert.equal(button(lists, 'View products'), undefined);
  await lists.click('View ingredients');
  assert.match(lists.html(), /Rolled oats/);

  globalThis.document = { activeElement: null, addEventListener() {}, removeEventListener() {} };
  for (const isAdmin of [true, false]) {
    const sheet = await mount(CompanyItemsSheet, { company: { id: 'recCedar', name: 'Cedar Milling' },
      group1Label: 'Group 1', isAdmin, onClose() {} }).render();
    assert.match(sheet.html(), /Rolled oats/);
    function findCatalog(node) {
      if (Array.isArray(node)) return node.map(findCatalog).find(Boolean);
      if (node?.type === FactoryItemsCatalog) return node;
      return node?.props && findCatalog(node.props.children);
    }
    const catalog = findCatalog(sheet.tree());
    assert.equal(catalog.type, FactoryItemsCatalog);
    const items = await mount(FactoryItemsCatalog, catalog.props).render();
    assert.equal(items.find(element => element.props['aria-label'] ?.startsWith('Actions for ')).length > 0, isAdmin);
    if (isAdmin) {
      await items.click(element => element.props['aria-label'] ?.startsWith('Actions for '));
      assert.ok(button(items, 'Mark as Group 1'));
    }
    await sheet.click('Products');
    assert.match(sheet.text(), missingProducts);
    assert.doesNotMatch(sheet.text(), emptyProducts);
    await sheet.click('Ingredients');
    assert.match(sheet.html(), /Rolled oats/);
  }
} finally {
  globalThis.fetch = original;
  if (originalDocument === undefined) delete globalThis.document;
  else globalThis.document = originalDocument;
}
console.log('Flexible Airtable wizard, optional lists, role gates, stale review and assignment passed.');
