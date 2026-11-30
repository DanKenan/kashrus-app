import { Check } from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';
import type { SourceMapping, SourceTable } from '../lib/sources';
import { assignTypeRule, classifySampleVenues, mappingBadge, matchingReady, typeValueCounts, uniqueTypes, type Samples, type TabData } from '../lib/sourcesSetup';
import { customFieldTypes, isMappedCustomField, type SourceSection, type ValueRule } from '../lib/sourcePreview';
import { sourceButton, sourceMatchingFields, splitBar, typeAssignments, typeToggle } from './SourceConnectSheet';
export const setupField = 'min-h-11 w-full min-w-0 rounded-lg border border-line-control bg-surface px-3 text-base text-ink focus-visible:ring-2 focus-visible:ring-gold';
export const setupPrimary = 'pressable min-h-12 w-full rounded-xl bg-gold-deep px-4 text-base font-semibold text-paper disabled:opacity-50';
function sanitizeTypeRules(m: SourceMapping): SourceMapping {
  const hasType = !!m.companies.type?.trim();
  const nextFactory = hasType ? uniqueTypes(m.companies.factoryValues || []) : [];
  const nextFood = hasType ? uniqueTypes(m.companies.foodServiceValues || []) : [];
  return {
    ...m,
    companies: {
      ...m.companies,
      ...(m.companies.factoryValues !== undefined ? { factoryValues: nextFactory } : {}),
      ...(m.companies.foodServiceValues !== undefined ? { foodServiceValues: nextFood } : {}),
    },
  };
}

export function MappingStep({ sheetsEditing, initial, guessed, tables, samples, byFile, onBack, onSave, busy }: { sheetsEditing?: boolean; initial: SourceMapping; guessed: string[]; tables: SourceTable[]; samples: Samples; byFile?: TabData['byFile']; onBack(): void; onSave(mapping: SourceMapping): void; busy: boolean }) {
  const [mapping, setMapping] = useState(() => sanitizeTypeRules(initial));
  const [subStep, setSubStep] = useState<'map' | 'split'>('map');
  const [openSections, setOpenSections] = useState(() => ({
    companies: !initial.companies.table || !initial.companies.name,
    ingredients: !!initial.ingredients.table && (!initial.ingredients.name || !initial.ingredients.companyLink),
    products: !!initial.products.table && (!initial.products.name || !initial.products.companyLink),
    fees: !initial.companies.table,
  }));
  const [showPreviewList, setShowPreviewList] = useState(false);
  const [newTypeValue, setNewTypeValue] = useState('');
  const [newTypeTarget, setNewTypeTarget] = useState<'factoryValues' | 'foodServiceValues'>('foodServiceValues');
  const [extraTypes, setExtraTypes] = useState<string[]>([]);
  const [customLabel, setCustomLabel] = useState<Partial<Record<SourceSection, string>>>({});
  const [guesses, setGuesses] = useState(guessed);
  const id = useId();
  const stepper = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(subStep);
  useEffect(() => {
    if (previousStep.current === subStep) return;
    previousStep.current = subStep;
    stepper.current?.scrollIntoView({ block: 'start' });
    heading.current?.focus({ preventScroll: true });
  }, [subStep]);
  function select(list: SourceSection, field: string, label: string, required = false) {
    const file = mapping[list].file;
    const config = mapping[list] as unknown as Record<string, string>;
    const path = `${list}.${field}`;
    const listTables = (file && byFile?.[file.id]?.tables) || tables;
    const options = field === 'table' ? listTables.map(table => table.name) :
      listTables.find(table => table.name === config.table)?.columns || [];
    const current = config[field] || '';
    return <div className="min-w-0 space-y-2" key={path}>
      <label htmlFor={`${id}-${path}`} className="block text-base">{label} {required && '*'} <span className="rounded-md bg-sunken px-2 text-xs text-ink-soft">{mappingBadge(guesses.includes(path))}</span></label>
      <select id={`${id}-${path}`} className={setupField} value={current} required={required}
        onChange={e => {
          const value = e.target.value;
          setMapping(m => sanitizeTypeRules({
            ...m,
            [list]: field === 'table' ? {
              table: value, name: '', ...(list !== 'companies' && { companyLink: '' }), ...(m[list].file && { file: m[list].file }),
            } : { ...m[list], [field]: value },
          }));
          if (list === 'companies' && (field === 'table' || (field === 'type' && !value))) setExtraTypes([]);
          setGuesses(previous => previous.filter(p => field === 'table' ? !p.startsWith(`${list}.`) : p !== path));
        }}>
        <option value="">— Not used —</option>
        {[...new Set([...options, ...(current ? [current] : [])])].map(option => <option key={option}>{option}</option>)}
      </select>
    </div>;
  }
  function customFields(section: SourceSection) {
    if (!sheetsEditing || !mapping[section].table) return null;
    const config = mapping[section] as unknown as Record<string, unknown>;
    const label = customLabel[section]?.trim() ?? '';
    const canAdd = label && isMappedCustomField(section, label) && !Object.hasOwn(config, label);
    return <div className="space-y-4">
      <h3 className="text-base font-semibold">Custom fields</h3>
      {Object.entries(config).filter(([field, column]) => typeof column === 'string' && isMappedCustomField(section, field))
        .map(([field, column]) => <div key={field} className="space-y-2">
          {select(section, field, field)}
          <label className="block space-y-2 text-base">Editing for {field}
            <select className={setupField} disabled={busy || !column} value={column ? mapping.editableCustomFields?.[section]?.[field] ?? '' : ''}
              onChange={e => {
                const rule = e.currentTarget.value as ValueRule | '';
                setMapping(m => {
                  const fields = { ...m.editableCustomFields?.[section] };
                  if (rule) return { ...m, editableCustomFields: { ...m.editableCustomFields, [section]: { ...fields, [field]: rule } } };
                  delete fields[field];
                  return { ...m, editableCustomFields: { ...m.editableCustomFields, [section]: fields } };
                });
              }}>
              <option value="">Read only</option>
              {Object.entries(customFieldTypes).map(([rule, text]) => <option value={rule} key={rule}>{text}</option>)}
            </select>
          </label>
        </div>)}
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 space-y-2">Custom field name
          <input className={setupField} maxLength={200} value={customLabel[section] ?? ''}
            onChange={e => setCustomLabel(previous => ({ ...previous, [section]: e.target.value }))}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.preventDefault(); }} />
        </label>
        <button type="button" className={sourceButton} disabled={!canAdd} onClick={() => {
          setMapping(m => ({ ...m, [section]: { ...m[section], [label]: '' } }));
          setCustomLabel(previous => ({ ...previous, [section]: '' }));
        }}>Add field</button>
      </div>
    </div>;
  }

  const companySamples = mapping.companies.file ? byFile?.[mapping.companies.file.id]?.samples || samples : samples;
  const rows = companySamples[mapping.companies.table] || [];
  const firstCompany = rows[0]?.fields;
  const firstCompanyName = firstCompany?.[mapping.companies.name]?.trim() || 'Untitled venue';
  const firstCompanyType = firstCompany?.[mapping.companies.type || '']?.trim();
  const ready = matchingReady(mapping);
  const split = classifySampleVenues(companySamples, mapping);
  const typeRows = typeValueCounts(companySamples, mapping, extraTypes);

  function addType() {
    const trimmed = newTypeValue.trim();
    if (busy || !trimmed) return;
    setMapping(m => assignTypeRule(m, trimmed, newTypeTarget));
    if (newTypeTarget === 'factoryValues' && !uniqueTypes(mapping.companies.factoryValues || []).length) {
      setExtraTypes(prev => uniqueTypes([...prev, trimmed]));
    }
    setNewTypeValue('');
  }

  function toggleSection(section: keyof typeof openSections) {
    setOpenSections(previous => ({ ...previous, [section]: !previous[section] }));
  }

  function editColumns(section: SourceSection) {
    return <button type="button" aria-expanded={openSections[section]} aria-controls={`${id}-${section}-columns`} disabled={busy}
      className="pressable min-h-11 rounded-lg border border-line-control bg-surface px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50"
      onClick={() => toggleSection(section)}>{openSections[section] ? 'Done editing' : 'Edit columns'}</button>;
  }

  const companyFields = [
    ['name', 'Name'], ['type', 'Type'], ['address', 'Address'], ['brand', 'Brand'], ['plant', 'Plant'],
  ] as const;
  const feeFields = [['companyFee', 'Company pays'], ['mashgiachFee', 'Supervision fee']] as const;
  const companyChips = matchedColumns(mapping.companies, companyFields);
  const feeChips = matchedColumns(mapping.companies, feeFields);
  const card = 'min-w-0 space-y-3 rounded-xl border border-line bg-surface p-4';
  const stepPill = 'flex min-h-11 items-center justify-center gap-1 rounded-full px-2 text-sm';
  const currentPill = 'border border-gold bg-gold-wash font-semibold text-gold-ink';
  const donePill = 'bg-ok-bg text-ok';

  return <form className="min-w-0 space-y-6" onSubmit={e => {
    e.preventDefault();
    if (busy || !ready) return;
    if (subStep === 'map') { setSubStep('split'); return; }
    const next = sanitizeTypeRules(mapping);
    if (sheetsEditing) {
      for (const section of ['companies', 'ingredients', 'products'] as const) {
        const config = { ...next[section] } as Record<string, unknown>;
        for (const field of Object.keys(config)) {
          if (!['table', 'name', 'companyLink'].includes(field) && config[field] === '') delete config[field];
        }
        Object.assign(next, { [section]: config });
      }
    }
    if (mapping.editableCustomFields) next.editableCustomFields = Object.fromEntries(
      (['companies', 'ingredients', 'products'] as const).map(section => {
        const config = next[section] as unknown as Record<string, unknown>;
        return [section, Object.fromEntries(Object.entries(mapping.editableCustomFields?.[section] ?? {})
          .filter(([field]) => typeof config[field] === 'string' && config[field]))];
      })
    );
    onSave(next);
  }}>
    <nav ref={stepper} aria-label="Source setup progress" className="grid grid-cols-3 gap-2">
      <span className={`${stepPill} ${donePill}`}><Check aria-hidden="true" className="h-4 w-4" />1. Source</span>
      <button type="button" aria-current={subStep === 'map' ? 'step' : undefined} disabled={busy}
        className={`${stepPill} ${subStep === 'map' ? currentPill : donePill}`} onClick={() => setSubStep('map')}>
        {subStep === 'split' && <Check aria-hidden="true" className="h-4 w-4" />}2. Map
      </button>
      <button type="button" aria-current={subStep === 'split' ? 'step' : undefined} disabled={busy || !ready}
        className={`${stepPill} ${subStep === 'split' ? currentPill : 'bg-sunken text-ink-soft disabled:opacity-50'}`}
        onClick={() => setSubStep('split')}>3. Split</button>
    </nav>
    {subStep === 'map' ? <>
      <header className="space-y-2">
        <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold text-ink">Match your columns</h2>
        <p className="text-base text-ink-soft">Check the auto-matched tables below, or expand any card to adjust columns.</p>
      </header>
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-ink">Companies table</h3>
          {mapping.companies.table && mapping.companies.name ? matchBadge(companyChips.length) : attentionBadge}
        </div>
        {mapping.companies.file && <p className="break-words text-sm text-ink">{mapping.companies.file.name}</p>}
        <p className="break-words text-sm text-ink-soft">{mapping.companies.table
          ? `Table: ${mapping.companies.table} · ${rows.length} ${rows.length === 1 ? 'row' : 'rows'} found`
          : 'Choose the table containing your companies.'}</p>
        {columnChips(companyChips)}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="min-w-0 flex-1 break-words text-sm text-ink-soft">
            {firstCompany && <>Sample: {firstCompanyName}{firstCompanyType && ` · ${firstCompanyType}`}</>}
          </div>
          {editColumns('companies')}
        </div>
        <fieldset id={`${id}-companies-columns`} hidden={!openSections.companies} disabled={busy} className="min-w-0 space-y-4 border-t border-line pt-3">
          {openSections.companies && <>
            {select('companies', 'table', 'Company table', true)}
            {select('companies', 'name', 'Company name', true)}
            {select('companies', 'address', 'Address')}
            {select('companies', 'type', 'Type')}
            {select('companies', 'brand', 'Brand (optional)')}
            {select('companies', 'plant', 'Plant / location (optional)')}
            {customFields('companies')}
          </>}
        </fieldset>
      </section>
      {(['ingredients', 'products'] as const).map(list => {
        const config = mapping[list];
        const title = list === 'ingredients' ? 'Ingredients table' : 'Products table';
        const scheduleFields = sourceMatchingFields[list].filter(([field]) => field !== 'name' && field !== 'companyLink');
        const chips = matchedColumns(config, [['name', 'Name'], ['companyLink', 'Link'], ...scheduleFields]);
        return <section key={list} className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-ink">{title}</h3>
            {config.table ? (config.name && config.companyLink ? matchBadge(chips.length) : attentionBadge) :
              <span className="rounded-full bg-sunken px-2 py-1 text-xs text-ink-soft">Optional</span>}
          </div>
          {config.file && <p className="break-words text-sm text-ink">{config.file.name}</p>}
          {config.table && <p className="break-words text-sm text-ink-soft">Table: {config.table}{config.companyLink && ` · linked via ${config.companyLink}`}</p>}
          {config.table && columnChips(chips)}
          {editColumns(list)}
          <fieldset id={`${id}-${list}-columns`} hidden={!openSections[list]} disabled={busy} className="min-w-0 space-y-4 border-t border-line pt-3">
            {openSections[list] && <>
              {select(list, 'table', 'Tab / table')}
              {config.table && <>
                {select(list, 'name', 'Name', true)}
                {select(list, 'companyLink', 'Link to company', true)}
                {sheetsEditing && scheduleFields.map(([field, label]) => select(list, field, label))}
                {customFields(list)}
              </>}
            </>}
          </fieldset>
        </section>;
      })}
      <section className={`min-w-0 space-y-3 rounded-xl border border-line p-4 ${openSections.fees ? 'bg-surface' : 'bg-sunken'}`}>
        <h3><button type="button" aria-expanded={openSections.fees} disabled={busy} onClick={() => toggleSection('fees')}
          className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-lg text-left text-base font-semibold text-ink">
          Fees &amp; optional columns
          {feeChips.length ? matchBadge(feeChips.length) :
            <span className="text-sm font-medium text-ink-soft">{openSections.fees ? 'Optional · Collapse' : 'Optional · Expand'}</span>}
        </button></h3>
        {openSections.fees ? <fieldset disabled={busy} className="min-w-0 space-y-3">
          {select('companies', 'companyFee', 'Company pays (yearly) (optional)')}
          <p className="text-sm text-ink-soft">What the company pays the agency each year.</p>
          {select('companies', 'mashgiachFee', 'Mashgiach supervision fee (per visit) (optional)')}
          <p className="text-sm text-ink-soft">What the mashgiach is paid for each visit.</p>
        </fieldset> : columnChips(feeChips)}
      </section>
      <button type="button" className={setupPrimary} disabled={busy || !ready} onClick={() => setSubStep('split')}>
        Next: Split Factories &amp; Food Service →
      </button>
      <button type="button" className={sourceButton} disabled={busy} onClick={onBack}>Back</button>
    </> : <>
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold text-ink">Factories vs Food Service</h2>
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-ink">
            {split.total ? `Live split preview (${split.total} ${split.total === 1 ? 'venue' : 'venues'})` : 'Live split preview'}
          </h3>
          {split.total > 0 && <button type="button" aria-expanded={showPreviewList}
            className="pressable min-h-11 rounded-md px-2 text-sm font-semibold text-gold-ink focus-visible:ring-2 focus-visible:ring-gold"
            onClick={() => setShowPreviewList(open => !open)}>{showPreviewList ? 'Hide list' : 'Preview list ›'}</button>}
        </div>
        {split.total ? splitBar(split.factories.length, split.foodService.length) :
          <p className="text-sm text-ink-soft">No sample rows loaded yet — rules you add below will apply as soon as your venues sync.</p>}
        {showPreviewList && split.total > 0 && <ul aria-label="Sample venues"
          className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line">
          {[...split.factories, ...split.foodService].map((venue, index) => {
            const factory = index < split.factories.length;
            return <li key={venue.id} className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0 break-words">
                <p className="font-medium text-ink">{venue.name}</p>
                {venue.type.trim() && <p className="text-xs text-ink-soft">{venue.type}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${factory ? 'bg-gold-wash text-gold-ink' : 'bg-info-bg text-info'}`}>
                {factory ? 'Factory' : 'Food Svc'}
              </span>
            </li>;
          })}
        </ul>}
      </section>
      <fieldset disabled={busy} className="min-w-0 space-y-4 rounded-xl border border-line bg-surface p-4">
        {!mapping.companies.type && <>
          <h3 className="text-base font-semibold text-ink">No Type column selected yet</h3>
          <p className="text-sm text-ink-soft">Without a Type column, all venues start as Factories. Pick a Type column now to split automatically, or continue as-is.</p>
          {select('companies', 'type', 'Type column')}
        </>}
        {!!mapping.companies.type && <>
          <h3 className="break-words text-base font-semibold text-ink">Assign by "{mapping.companies.type || 'Type'}" column</h3>
          <p className="text-sm text-ink-soft">Each value appears once — pick where it goes:</p>
          {typeRows.length ? typeAssignments(typeRows, (value, target) => setMapping(m => assignTypeRule(m, value, target))) :
            <p className="text-sm text-ink-soft">No type values found in the sample rows yet. Add a type value below if you know what your column contains.</p>}
          <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
            <label className="min-w-0 grow basis-40 space-y-1 text-sm text-ink-soft">Add a type value
              <input id={`${id}-new-type-value`} className={setupField} value={newTypeValue}
                onChange={e => setNewTypeValue(e.target.value)} onKeyDown={e => {
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  addType();
                }} />
            </label>
            {typeToggle('New type destination', newTypeTarget, setNewTypeTarget)}
            <button type="button" className={sourceButton} disabled={!newTypeValue.trim()} onClick={addType}>+ Add</button>
          </div>
        </>}
      </fieldset>
      <p className="rounded-xl border border-line bg-warn-bg p-3.5 text-sm text-ink">
        Unmatched or blank types: default to Factory (you can override any single venue anytime in its Company settings).
      </p>
      <button type="submit" className={setupPrimary} disabled={busy || !ready}>
        {busy ? 'Saving…' : split.total ? `Save & Sync (${split.factories.length} ${split.factories.length === 1 ? 'Factory' : 'Factories'} · ${split.foodService.length} Food Svc)` : 'Save & Sync'}
      </button>
      <button type="button" className={sourceButton} disabled={busy} onClick={() => setSubStep('map')}>Back to columns</button>
    </>}
    <p className="text-base text-ink-soft">You can change these matches later.</p>
  </form>;
}

function matchedColumns(config: object, fields: readonly (readonly [string, string])[]) {
  const columns = config as Record<string, unknown>;
  return fields.filter(([key]) => columns[key]).map(([key, label]) => `${label} → ${columns[key]}`);
}

function columnChips(chips: string[]) {
  if (!chips.length) return null;
  return <div className="flex flex-wrap gap-1.5">
    {chips.map(chip => <span key={chip} className="max-w-full break-words rounded-md bg-sunken px-2 py-1 text-xs text-ink-soft">{chip}</span>)}
  </div>;
}

function matchBadge(count: number) {
  return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ok-bg px-2 py-1 text-xs font-semibold text-ok">
    {count} matched <Check aria-hidden="true" className="h-4 w-4" />
  </span>;
}
const attentionBadge = <span className="rounded-full bg-warn-bg px-2 py-1 text-xs font-semibold text-warn">Needs attention</span>;
