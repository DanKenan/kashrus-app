import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MappingStep } from '../../src/components/MappingStep.tsx';
import { mapSourceLists } from '../../src/server/sources/mapping.ts';
import { classifyPlace } from '../../src/server/inspections/food-service.ts';
import { FlexibleAirtableWizard, SourceConnectForm } from '../../src/components/SourceConnectSheet.tsx';
import { emptyMapping } from '../../src/lib/sources.ts';
import { assignChip, classifySampleVenues, typeValueCounts } from '../../src/lib/sourcesSetup.ts';
import { mount, recordFetch } from './lib/mini-render.mjs';

globalThis.document = { activeElement: null, addEventListener() {}, removeEventListener() {} };

const samples = { Companies: [
  { id: 'valley', fields: { Name: ' Valley Kitchen ', Type: ' Cafe ' } },
  { id: 'hill', fields: { Name: 'Hill Bakery', Type: 'cAFE' } },
  { id: 'cedar', fields: { Name: 'Cedar Mills', Type: 'Mill' } },
  { id: 'oak', fields: { Name: 'Oak Grove Dairy', Type: ' ' } },
] };
const tables = [
  { name: 'Companies', columns: ['Name', 'Type', 'Fee'] },
  { name: 'Ingredients', columns: ['Name', 'Company'] },
  { name: 'Products', columns: ['Name', 'Company'] },
];
const initial = {
  ...emptyMapping(),
  companies: { table: 'Companies', name: 'Name', type: 'Type', companyFee: 'Fee',
    factoryValues: [' MILL ', 'Mill', ' CAFE ', 'Dairy'], foodServiceValues: [' cafe ', 'Cafe', 'Restaurant'] },
};

assert.deepEqual(typeValueCounts(samples, initial), [
  { value: 'Cafe', count: 2, target: 'food_service' },
  { value: 'Mill', count: 1, target: 'factory' },
  { value: 'Dairy', count: 0, target: 'factory' },
  { value: 'Restaurant', count: 0, target: 'food_service' },
]);
const split = classifySampleVenues(samples, initial);
assert.equal(split.total, 4);
assert.deepEqual(split.factories.map(({ name, reason }) => [name, reason]), [
  ['Cedar Mills', 'rule'], ['Oak Grove Dairy', 'default'],
]);
assert.deepEqual(split.foodService, [
  { id: 'valley', name: 'Valley Kitchen', type: ' Cafe ', reason: 'rule' },
  { id: 'hill', name: 'Hill Bakery', type: 'cAFE', reason: 'rule' },
]);
const unknown = { Companies: [{ id: 'unknown', fields: { Name: ' ', Type: 'Unknown' } }] };
assert.deepEqual(classifySampleVenues(unknown, initial).factories, [
  { id: 'unknown', name: 'Untitled venue', type: 'Unknown', reason: 'default' },
]);
const reassigned = assignChip(initial, ' caFE ', 'factoryValues');
assert.deepEqual(reassigned.companies.factoryValues, ['MILL', 'CAFE', 'Dairy']);
assert.deepEqual(reassigned.companies.foodServiceValues, ['Restaurant']);
assert.equal(initial.companies.foodServiceValues.length, 3);

const button = (view, label) => view.buttons().find(b => b.label.trim() === label)?.el;
const control = (view, suffix) => view.find(e => e.props.id?.endsWith(suffix))[0];
const disclosure = (view, section) => view.find(e => e.props['aria-controls']?.endsWith(`-${section}-columns`))[0];
const choice = (view, label) => view.find(e => e.props['aria-label'] === label)[0];
const input = (view, name) => view.find(e => e.type === 'input' && e.props.name === name)[0];
const widths = view => view.find(e => ['bg-gold-deep', 'bg-info-deep'].includes(e.props.className) && e.props.style)
  .map(e => e.props.style.width);

const save = [];
const setupProps = { guessed: ['companies.name'], initial, samples, tables, busy: false, onBack() {}, onSave(value) { save.push(value); } };
const incomplete = await mount(MappingStep, { ...setupProps, initial: {
  ...emptyMapping(),
  ingredients: { table: 'Ingredients', name: 'Name', companyLink: '' },
  products: { table: 'Products', name: '', companyLink: 'Company' },
} }).render();
for (const section of ['companies', 'ingredients', 'products']) assert.equal(disclosure(incomplete, section).props['aria-expanded'], true);
assert.match(incomplete.text(), /Needs attention/);
assert.equal(button(incomplete, '3. Split').props.disabled, true);
assert.equal(button(incomplete, 'Fees & optional columns Optional · Collapse').props['aria-expanded'], true);
assert.equal(control(incomplete, '-companies.companyFee').type, 'select');

const view = await mount(MappingStep, setupProps).render();
for (const label of ['1. Source', '2. Map', '3. Split', 'Companies table', 'Ingredients table', 'Products table', 'Fees & optional columns']) {
  assert.ok(view.text().includes(label), label);
}
assert.equal(button(view, '2. Map').props['aria-current'], 'step');
assert.match(view.text(), /2 matched.*Companies · 4 rows found.*Name → Name.*Type → Type.*Sample: Valley Kitchen · Cafe/);
assert.match(view.text(), /Company pays → Fee/);
assert.equal(disclosure(view, 'companies').props['aria-expanded'], false);
await view.click('Edit columns');
assert.equal(disclosure(view, 'companies').props['aria-expanded'], true);
assert.equal(control(view, '-companies.name').props.value, 'Name');
assert.match(view.text(), /Guessed/);
await view.click('Done editing');
assert.equal(control(view, '-companies.name'), undefined);
await view.click('Next: Split Factories & Food Service');
assert.equal(button(view, '3. Split').props['aria-current'], 'step');
assert.deepEqual(widths(view), ['50%', '50%']);
assert.match(view.text(), /Live split preview \(4 venues\).*2 Factories.*2 Food Service/);
assert.equal(view.find(e => e.props['aria-label'] === 'Sample venues').length, 0);
await view.click('Preview list');
assert.match(view.html(), /Valley Kitchen.*bg-info-bg text-info.*Food Svc/);
assert.match(view.html(), /Cedar Mills.*bg-gold-wash text-gold-ink.*Factory/);
for (const { fields } of samples.Companies) assert.ok(view.text().includes(fields.Name.trim()));
assert.equal(view.find(e => e.props['aria-label'] === 'Cafe: Food Svc').length, 1);
assert.match(view.text(), /Cafe \(\s*2\s*\)/);
assert.equal(choice(view, 'Cafe: Food Svc').props['aria-pressed'], true);
await view.click(e => e.props['aria-label'] === 'Cafe: Factory');
assert.equal(choice(view, 'Cafe: Factory').props['aria-pressed'], true);
assert.deepEqual(widths(view), ['100%', '0%']);
await view.click('Hide list');
assert.equal(view.find(e => e.props['aria-label'] === 'Sample venues').length, 0);

assert.equal(view.find(e => e.type === 'input').length, 1);
assert.equal(button(view, '+ Add').props.disabled, true);
await view.type('new-type-value', '  Catering  ');
let prevented = false;
control(view, '-new-type-value').props.onKeyDown({
  key: 'Enter', nativeEvent: { isComposing: false }, preventDefault() { prevented = true; },
});
await view.render();
assert.equal(prevented, true);
assert.equal(save.length, 0);
assert.equal(control(view, '-new-type-value').props.value, '');
assert.equal(choice(view, 'Catering: Food Svc').props['aria-pressed'], true);
await view.click(e => e.props['aria-label'] === 'Factory');
await view.type('new-type-value', ' catering ');
await view.click('+ Add');
assert.equal(view.find(e => e.props['aria-label'] === 'catering: Factory').length, 1);
assert.equal(choice(view, 'catering: Factory').props['aria-pressed'], true);
assert.equal(control(view, '-new-type-value').props.value, '');
assert.ok(button(view, 'Save & Sync (4 Factories · 0 Food Svc)'));
await view.submit();
assert.deepEqual(save[0].companies.factoryValues, ['MILL', 'CAFE', 'Dairy', 'catering']);
assert.deepEqual(save[0].companies.foodServiceValues, ['Restaurant']);
await view.click('2. Map');
assert.ok(button(view, 'Next: Split Factories & Food Service →'));
await view.submit();
assert.equal(save.length, 1);
assert.match(view.text(), /Factories vs Food Service/);
await view.submit();
assert.deepEqual(save[1], save[0]);

const noType = await mount(MappingStep, { ...setupProps, initial: {
  ...emptyMapping(), companies: { table: 'Companies', name: 'Name' },
} }).render();
await noType.click('3. Split');
assert.match(noType.text(), /No Type column selected yet/);
assert.equal(noType.find(e => e.type === 'input' && e.props.id?.endsWith('-new-type-value')).length, 0);
assert.deepEqual(widths(noType), ['100%', '0%']);
await noType.type('companies.type', 'Type');
assert.equal(noType.find(e => e.type === 'input' && e.props.id?.endsWith('-new-type-value')).length, 1);
assert.match(noType.text(), /Assign by "\s*Type\s*" column/);
assert.equal(choice(noType, 'Cafe: Factory').props['aria-pressed'], true);

const airtableMapping = {
  ...initial,
  companies: { ...initial.companies, factoryValues: ['Mill'], foodServiceValues: ['Cafe'] },
  ingredients: { table: 'Ingredients', name: 'Name', companyLink: 'Company' },
  products: { table: 'Products', name: 'Name', companyLink: 'Company' },
};
const connection = { sourceType: 'airtable', baseId: 'appDemo', hasKey: true };
const callbacks = { onSaved() {}, onClose() {} };
const v1Calls = recordFetch({
  '/api/sources/test': { ok: true, access: 'read', tables, samples },
  'PUT /api/sources/connection': { ok: true },
});
const v1 = await mount(SourceConnectForm, { ...callbacks, connection: { ...connection, mapping: airtableMapping } }).render();
await v1.click('Test connection');
assert.deepEqual(widths(v1), ['50%', '50%']);
await v1.type('foodServiceValues', ' mill , MILL ');
assert.equal(choice(v1, 'Mill: Food Svc').props['aria-pressed'], true);
assert.deepEqual(widths(v1), ['75%', '25%']);
await v1.click(e => e.props['aria-label'] === 'Mill: Factory');
assert.equal(input(v1, 'foodServiceValues').props.value, '');
assert.equal(input(v1, 'factoryValues').props.value, 'Mill');
await v1.click(e => e.props['aria-label'] === 'Cafe: Food Svc');
assert.equal(input(v1, 'foodServiceValues').props.value, 'Cafe');
assert.deepEqual(widths(v1), ['50%', '50%']);
await v1.submit();
assert.deepEqual(v1Calls.at(-1)[2].mapping.companies.foodServiceValues, ['Cafe']);

const airtableTable = { id: 'tblCompanies', name: 'Companies', fields: [
  { id: 'fldName', name: 'Name', type: 'singleLineText' },
  { id: 'fldType', name: 'Type', type: 'singleSelect', options: { choices: [{ name: 'Cafe' }, { name: 'Mill' }] } },
] };
const entities = [{ id: 'company', kind: 'company', tableId: airtableTable.id, fields: {
  name: { fieldId: 'fldName', expectedType: 'singleLineText', writable: false },
  type: { fieldId: 'fldType', expectedType: 'singleSelect', writable: false },
} }];
const venues = samples.Companies.map(({ id, fields }) => ({ id, name: fields.Name.trim(), type: fields.Type.trim() }));
const v2Calls = recordFetch({
  '/api/sources/test': { ok: true, access: 'read', tables: [airtableTable] },
  '/api/sources/airtable-mapping/preview': { issues: [], connected: {}, fields: {}, relationships: {}, companies: [] },
  '/api/sources/connection': { status: 'ok' },
  '/api/food-service': {
    candidates: venues.slice(2),
    places: venues.slice(0, 2).map(venue => ({ ...venue, source: 'connected', typeMatched: true })),
  },
});
const v2 = await mount(FlexibleAirtableWizard, { ...callbacks,
  connection: { ...connection, mapping: { ...emptyMapping(), version: 2, entities, relationships: [] } },
}).render();
await v2.click('Find your Airtable tables');
await v2.click('Continue');
assert.match(v2.text(), /Factories vs Food Service/);
assert.equal(choice(v2, 'Cafe: Factory').props['aria-pressed'], true);
await v2.click(e => e.props['aria-label'] === 'Cafe: Food Svc');
assert.equal(input(v2, 'foodServiceValues').props.value, 'Cafe');
await v2.type('factoryValues', ' mill , MILL ');
assert.equal(v2.find(e => e.props['aria-label'] === 'mill: Factory').length, 1);
await v2.click(e => e.props['aria-label'] === 'mill: Factory');
assert.equal(input(v2, 'factoryValues').props.value, 'mill');
await v2.click('Continue');
await v2.click('Save connection');
assert.deepEqual(v2Calls.find(([method]) => method === 'PUT')[2].mapping.companies.foodServiceValues, ['Cafe']);
assert.deepEqual(widths(v2), ['50%', '50%']);
await v2.type('Search venues by name', 'Cedar Mills');
await v2.click(/^\s*Food service\s*$/);
assert.deepEqual(widths(v2), ['25%', '75%']);
assert.match(button(v2, 'Food service').props.className, /bg-info-deep text-paper/);

// P2 #1: Clicking an already-active default Factory toggle must NOT activate server factoryValues allowlist!
const openSave = [];
const openSamples = {
  Companies: [
    { id: 'c1', fields: { Name: 'Cedar Mills', Type: 'Mill' } },
    { id: 'c2', fields: { Name: 'Hill Bakery', Type: 'Bakery' } },
    { id: 'c3', fields: { Name: 'Oak Grove Dairy', Type: '' } },
  ],
};
const openView = await mount(MappingStep, {
  initial: { ...emptyMapping(), companies: { table: 'Companies', name: 'Name', type: 'Type' } },
  guessed: [], tables, samples: openSamples, busy: false, onBack() {}, onSave(next) { openSave.push(next); },
}).render();
await openView.click('Next: Split Factories & Food Service →');
await openView.click(e => e.props['aria-label'] === 'Mill: Factory');
await openView.click(e => e.props['aria-label'] === 'Bakery: Food Svc');
await openView.click(e => e.props['aria-label'] === 'Bakery: Factory');
await openView.submit();
assert.equal(openSave.length, 1);
assert.deepEqual(openSave[0].companies.factoryValues ?? [], []);
assert.deepEqual(openSave[0].companies.foodServiceValues ?? [], []);
const mappedAll = mapSourceLists({ companies: openSamples.Companies, ingredients: [], products: [] }, openSave[0]);
assert.equal(mappedAll.companies.length, 3);
assert.equal(mappedAll.otherCompanies?.length ?? 0, 0);

// P2 #2: Airtable v1 and v2 must preserve type values containing commas (e.g. "Café, Bakery") without splitting!
const commaSamples = {
  Companies: [
    { id: 'c1', fields: { Name: 'Valley Kitchen', Type: 'Café, Bakery' } },
    { id: 'c2', fields: { Name: 'Cedar Mills', Type: 'Mill' } },
  ],
};
const v1CommaCalls = recordFetch({
  '/api/sources/test': { ok: true, access: 'read', tables, samples: commaSamples },
  'PUT /api/sources/connection': { ok: true },
});
const v1Comma = await mount(SourceConnectForm, {
  ...callbacks,
  connection: { ...connection, mapping: { ...airtableMapping, companies: { table: 'Companies', name: 'Name', type: 'Type' } } },
}).render();
await v1Comma.click('Test connection');
await v1Comma.click(e => e.props['aria-label'] === 'Café, Bakery: Food Svc');
assert.deepEqual(widths(v1Comma), ['50%', '50%']);
await v1Comma.submit();
assert.deepEqual(v1CommaCalls.at(-1)[2].mapping.companies.foodServiceValues, ['Café, Bakery']);
assert.deepEqual(v1CommaCalls.at(-1)[2].mapping.companies.factoryValues, []);

const commaTable = { id: 'tblCompanies', name: 'Companies', fields: [
  { id: 'fldName', name: 'Name', type: 'singleLineText' },
  { id: 'fldType', name: 'Type', type: 'singleSelect', options: { choices: [{ name: 'Café, Bakery' }, { name: 'Mill' }] } },
] };
const v2CommaCalls = recordFetch({
  '/api/sources/test': { ok: true, access: 'read', tables: [commaTable] },
  '/api/sources/airtable-mapping/preview': { issues: [], connected: {}, fields: {}, relationships: {}, companies: [] },
  '/api/sources/connection': { status: 'ok' },
  '/api/food-service': { candidates: [], places: [] },
});
const v2Comma = await mount(FlexibleAirtableWizard, {
  ...callbacks,
  connection: { ...connection, mapping: { ...emptyMapping(), version: 2, entities, relationships: [] } },
}).render();
await v2Comma.click('Find your Airtable tables');
await v2Comma.click('Continue');
await v2Comma.click(e => e.props['aria-label'] === 'Café, Bakery: Food Svc');
await v2Comma.click('Continue');
await v2Comma.click('Save connection');
const v2Put = v2CommaCalls.find(([method]) => method === 'PUT')[2];
assert.deepEqual(v2Put.mapping.companies.foodServiceValues, ['Café, Bakery']);
assert.deepEqual(v2Put.mapping.companies.factoryValues, []);

// P2 #3: Blank company type preview must match server classifyPlace even with whitespace-only saved rule strings!
const wsMapping = { ...emptyMapping(), companies: { table: 'Companies', name: 'Name', type: 'Type', foodServiceValues: ['   '] } };
const wsSplit = classifySampleVenues({ Companies: [{ id: 'c3', fields: { Name: 'Oak Grove Dairy', Type: '' } }] }, wsMapping);
assert.equal(classifyPlace({ id: 'c3', type: '' }, wsMapping.companies.foodServiceValues), 'food_service');
assert.equal(wsSplit.foodService.length, 1);
assert.equal(wsSplit.factories.length, 0);

// Round 2 P2 #1: Clearing the Type column clears stale factoryValues allowlist so mapSourceLists keeps all full company records!
const clearedSave = [];
const clearedView = await mount(MappingStep, {
  initial: { ...emptyMapping(), companies: { table: 'Companies', name: 'Name', type: 'Type', factoryValues: ['Mill'], foodServiceValues: ['Cafe'] } },
  guessed: [], tables, samples: openSamples, busy: false, onBack() {}, onSave(next) { clearedSave.push(next); },
}).render();
await clearedView.click('Edit columns', 0);
await clearedView.type('companies.type', '');
await clearedView.click('Next: Split Factories & Food Service →');
assert.match(clearedView.text(), /No Type column selected yet/);
assert.equal(clearedView.find(e => e.type === 'input' && e.props.id?.endsWith('-new-type-value')).length, 0);
assert.ok(button(clearedView, 'Save & Sync (3 Factories · 0 Food Svc)'));
await clearedView.submit();
assert.equal(clearedSave.length, 1);
assert.deepEqual(clearedSave[0].companies.factoryValues ?? [], []);
assert.deepEqual(clearedSave[0].companies.foodServiceValues ?? [], []);
const mappedAfterClear = mapSourceLists({ companies: openSamples.Companies, ingredients: [], products: [] }, clearedSave[0]);
assert.equal(mappedAfterClear.companies.length, 3);
assert.equal(mappedAfterClear.otherCompanies?.length ?? 0, 0);

// Round 2 P2 #2: Legacy whitespace-only Food Service rule produces consistent Step 3 preview AND saved payload!
const legacyWsSave = [];
const legacyWsView = await mount(MappingStep, {
  initial: { ...emptyMapping(), companies: { table: 'Companies', name: 'Name', type: 'Type', foodServiceValues: ['   '] } },
  guessed: [], tables, samples: { Companies: [{ id: 'c3', fields: { Name: 'Oak Grove Dairy', Type: '' } }] },
  busy: false, onBack() {}, onSave(next) { legacyWsSave.push(next); },
}).render();
await legacyWsView.click('Next: Split Factories & Food Service →');
assert.ok(button(legacyWsView, 'Save & Sync (1 Factory · 0 Food Svc)'));
await legacyWsView.submit();
assert.equal(legacyWsSave.length, 1);
assert.deepEqual(legacyWsSave[0].companies.foodServiceValues, []);
assert.equal(classifyPlace({ id: 'c3', type: '' }, legacyWsSave[0].companies.foodServiceValues), 'factory');

// P3 #1: splitBar exposes live region status for screen readers
assert.match(openView.html(), /role="status"[^>]*aria-live="polite"/);

for (const name of ['MappingStep', 'SourcesSheet']) {
  const source = readFileSync(`src/components/${name}.tsx`, 'utf8');
  assert.doesNotMatch(source, /(?:bg|text|border)-(?:amber|red|green|gray|white|black)-?\d*|#[a-f\d]{3,8}\b/i, name);
  assert.doesNotMatch(source, /text-lg|placeholder=|defaultValue=/, name);
}
console.log('Source mapping cards, sample split, custom rules, save payload, and Airtable rule and picker parity: OK');
