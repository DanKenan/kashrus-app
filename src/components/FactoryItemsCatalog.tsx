import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import type { SourceAttachment } from '../lib/sources';

export interface CatalogItem {
  id: string;
  name: string;
  brand?: string;
  plant?: string;
  certifyingAgency?: string;
  statusRaw?: string;
  expiresOn?: string;
  dpm?: string | null;
  code?: string;
  symbolRequired?: boolean;
  symbolRaw?: string;
  attachments?: SourceAttachment[];
}

export const catalogButton = 'pressable min-h-11 rounded-lg border border-line-control px-3 py-2 font-medium focus-visible:ring-2 focus-visible:ring-gold aria-pressed:bg-sunken';
export const catalogInput = 'min-h-11 w-full rounded-xl border border-line-control bg-surface px-3 text-sm text-ink placeholder:text-ink-faint focus-visible:ring-2 focus-visible:ring-gold';
export const pill = 'inline-flex items-center max-w-full break-words rounded-full px-2 py-0.5 text-xs font-medium leading-tight';
const neutral = 'bg-sunken text-ink-soft';

export function renderSearchField({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <div className={`relative ${className}`}>
    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
    <input type="search" dir="auto" {...props}
      className="min-h-11 w-full rounded-xl border border-line-control bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus-visible:ring-2 focus-visible:ring-gold" />
  </div>;
}

export function filterPillClass(active: boolean, tone: 'default' | 'bad' | 'warn' = 'default') {
  const base = 'inline-flex items-center rounded-full border px-2.5 py-1.5 text-xs font-semibold leading-none transition-colors';
  if (active) {
    if (tone === 'bad') return `${base} border-bad bg-bad text-paper`;
    if (tone === 'warn') return `${base} border-warn bg-warn text-paper`;
    return `${base} border-ink bg-ink text-paper`;
  }
  if (tone === 'bad') return `${base} border-bad/30 bg-bad-bg text-bad`;
  if (tone === 'warn') return `${base} border-warn/30 bg-warn-bg text-warn`;
  return `${base} border-line bg-surface text-ink-soft`;
}

export function renderFilterPill({ key, label, active, tone = 'default', onClick }: {
  key: string; label: string; active: boolean; tone?: 'default' | 'bad' | 'warn'; onClick(): void;
}) {
  return <button key={key} type="button" aria-pressed={active} onClick={onClick}
    className="pressable inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full py-1.5 focus-visible:ring-2 focus-visible:ring-gold">
    <span className={filterPillClass(active, tone)}>{label}</span>
  </button>;
}

export function kosherTone(value: string) {
  if (/pareve|parve/i.test(value)) return 'bg-ok-bg text-ok';
  if (/dairy|chalav|milk/i.test(value)) return 'bg-info-bg text-info';
  if (/meat|fleish/i.test(value)) return 'bg-bad-bg text-bad';
  return 'bg-gold-wash text-gold-ink';
}

export function renderSegmentedTabs<T extends string>({ tabs, selected, onSelect, label, id }: {
  tabs: { key: T; label: React.ReactNode }[]; selected: T; onSelect(key: T): void; label: string; id: string;
}) {
  return <div role="tablist" aria-label={label} className="flex gap-1 rounded-xl border border-line bg-sunken p-1">
    {tabs.map(({ key, label }, index) => <button key={key} type="button" role="tab" id={`${id}-${key}-tab`}
      aria-controls={`${id}-${key}`}
      aria-selected={selected === key} tabIndex={selected === key ? 0 : -1} onClick={() => onSelect(key)}
      onKeyDown={event => {
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
          step ? (index + (rtl ? -step : step) + tabs.length) % tabs.length : -1;
        if (next < 0) return;
        event.preventDefault();
        onSelect(tabs[next].key);
        (event.currentTarget as HTMLButtonElement).parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
      }} className="min-h-11 min-w-0 flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-soft transition-colors focus-visible:ring-2 focus-visible:ring-gold aria-selected:bg-surface aria-selected:text-ink aria-selected:tactile-1">
      {label}
    </button>)}
  </div>;
}

export function matchesFields(query: string, fields: (string | null | undefined)[]) {
  return fields.some(value => value?.toLocaleLowerCase().includes(query));
}

export function dueRank(row: { status?: string; nextDue?: string | null } | undefined, today?: string) {
  if (row?.status === 'overdue') return 0;
  const days = row?.nextDue && today ? (Date.parse(row.nextDue) - Date.parse(today)) / 86_400_000 : Infinity;
  if (days >= 0 && days <= 14) return 1;
  return 2;
}

export function dueAccent(rank: number, scheduled?: boolean, followUp?: boolean) {
  return rank === 0 ? 'border-s-bad' : rank === 1 || followUp ? 'border-s-warn' : scheduled ? 'border-s-ok' : 'border-s-line-strong';
}

export function shortGridDate(iso?: string) {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso;
  const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(parsed.getTime())) return iso;
  const md = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(parsed);
  return `${md} '${match[1].slice(2)}`;
}

function ItemPill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span dir="auto" className={`${pill} ${tone}`}>{children}</span>;
}

const filters = ['All', 'Expiring', 'No cert', 'Certs'] as const;
type Filter = typeof filters[number];

export function FactoryItemsCatalog<T extends CatalogItem>({ items, label, certificatesSupported, showAttachments = true, certificate, actions, details }: {
  key?: string; items: T[]; label: string; certificatesSupported?: boolean; showAttachments?: boolean;
  certificate?(item: T): React.ReactNode;
  actions?(item: T): React.ReactNode;
  details?(item: T): React.ReactNode;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [view, setView] = useState<'Cards' | 'Grid'>('Cards');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [letter, setLetter] = useState<string | null>(null);
  const actionTrigger = useRef<HTMLElement | null>(null);
  const rows = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const day = today.getTime() - today.getTimezoneOffset() * 60_000;
    return items.map(item => {
      const days = item.expiresOn ? (Date.parse(item.expiresOn) - day) / 86_400_000 : Infinity;
      return { item, noCert: !item.certifyingAgency?.trim(), expiring: days <= 30, expired: days < 0, hasFiles: showAttachments && !!item.attachments?.length };
    });
  }, [items, showAttachments]);
  const counts = useMemo(() => rows.reduce((result, row) => {
    result.Expiring += Number(row.expiring);
    result['No cert'] += Number(row.noCert);
    result.Certs += Number(row.hasFiles);
    return result;
  }, { All: rows.length, Expiring: 0, 'No cert': 0, Certs: 0 }), [rows]);
  const showCerts = certificatesSupported || counts.Certs > 0;
  const activeFilter = filter === 'Certs' && !showCerts ? 'All' : filter;
  useEffect(() => {
    if (filter === 'Certs' && !showCerts) setFilter('All');
  }, [filter, showCerts]);
  const needle = query.trim().toLocaleLowerCase();
  const shown = useMemo(() => rows.filter(({ item, expiring, noCert, hasFiles }) =>
    matchesFields(needle, [item.name, item.brand, item.plant, item.certifyingAgency, item.code, item.statusRaw, item.dpm]) &&
    (activeFilter === 'All' || activeFilter === 'Expiring' && expiring || activeFilter === 'No cert' && noCert || activeFilter === 'Certs' && hasFiles)),
  [rows, needle, activeFilter]);
  const toggle = (itemId: string, trigger: HTMLElement | null) => {
    actionTrigger.current = trigger;
    const closing = expanded === itemId;
    setExpanded(closing ? null : itemId);
    if (closing && letter === itemId) setLetter(null);
  };

  function renderRow(row: typeof rows[number], index: number) {
    const { item, noCert, expired, expiring } = row;
    const panelId = `${id}-${index}`;
    const dpmLabel = item.dpm === 'dairy_equipment' ? 'DE' : item.dpm ? item.dpm[0].toUpperCase() + item.dpm.slice(1) : '';
    const rawStatus = item.statusRaw?.trim() || '';
    const sameStatus = !!dpmLabel && !!rawStatus && (
      rawStatus.toLowerCase() === dpmLabel.toLowerCase() ||
      (item.dpm === 'dairy_equipment' && /^(d\.?e\.?|dairy[\s_-]+equipment)$/i.test(rawStatus))
    );
    const statusPill = (dpmLabel || rawStatus) && <span className="inline-flex flex-wrap items-center gap-1">
      {dpmLabel && <ItemPill tone={kosherTone(item.dpm || dpmLabel)}>{dpmLabel}</ItemPill>}
      {rawStatus && !sameStatus && <ItemPill tone={dpmLabel ? neutral : kosherTone(rawStatus)}>{rawStatus}</ItemPill>}
    </span>;
    const agency = <ItemPill tone={noCert ? 'bg-bad-bg text-bad font-medium' : 'bg-gold-wash text-gold-ink font-medium'}>
      {item.certifyingAgency?.trim() || (view === 'Grid' ? <abbr title="No certification on file" className="no-underline">No cert</abbr> : 'No certification on file')}
    </ItemPill>;
    const fullExpiry = item.expiresOn && <ItemPill tone={expired ? 'bg-bad-bg text-bad' : expiring ? 'bg-warn-bg text-warn' : neutral}>
      {`Expires ${item.expiresOn}`}
    </ItemPill>;
    const symbolRaw = item.symbolRaw?.trim() || '';
    const symbolText = item.symbolRequired === true
      ? (symbolRaw ? `Symbol req. · ${symbolRaw}` : 'Symbol req.')
      : item.symbolRequired === false
        ? (symbolRaw ? `Symbol not req. · ${symbolRaw}` : 'Symbol not req.')
        : symbolRaw ? `Symbol · ${symbolRaw}` : '';
    const extra = <>{item.code && <ItemPill tone={`${neutral} font-mono`}>{item.code}</ItemPill>}
      {symbolText && <ItemPill tone={neutral}>{symbolText}</ItemPill>}</>;
    const filePanel = certificate?.(item) || (row.hasFiles && <ul>{item.attachments?.map(file => <li key={file.id} dir="auto">{file.filename}</li>)}</ul>);
    const files = filePanel && <button type="button"
      className="pressable inline-flex min-h-11 items-center py-1.5 focus-visible:ring-2 focus-visible:ring-gold"
      aria-expanded={letter === item.id} aria-controls={`${panelId}-letter`} onClick={() => setLetter(letter === item.id ? null : item.id)}>
      <span className="inline-flex items-center rounded-full border border-line bg-sunken px-2.5 py-1 text-xs font-medium text-ink">
        Letter{row.hasFiles ? ` (${item.attachments?.length})` : ''}
      </span>
    </button>;
    const menu = actions?.(item);
    const open = expanded === item.id;
    const subtitle = [item.brand, item.plant].filter(Boolean).join(' · ');
    const cardName = <><span dir="auto" className="block break-words text-sm font-semibold leading-snug text-ink">{item.name}</span>
      {subtitle && <span dir="auto" className="block break-words text-xs text-ink-soft">{subtitle}</span>}</>;
    const gridName = <><span dir="auto" className="block break-words text-sm font-semibold leading-snug text-ink">{item.name}</span>
      {subtitle && <span dir="auto" className="block truncate text-xs text-ink-soft">{subtitle}</span>}</>;
    const menuButton = <button type="button" data-item-actions="true" aria-label={`Actions for ${item.name}`} aria-expanded={open} aria-controls={panelId}
      className="pressable flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg focus-visible:ring-2 focus-visible:ring-gold"
      onClick={event => toggle(item.id, event.currentTarget)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-sm font-semibold text-ink-soft">⋯</span>
    </button>;
    const letterPanel = <div id={`${panelId}-letter`}>{letter === item.id && filePanel}</div>;
    if (view === 'Grid') return <React.Fragment key={item.id}>
      <tr className="cursor-pointer border-b border-line last:border-b-0" onClick={event => toggle(item.id, event.currentTarget.querySelector('[data-item-actions="true"]'))}>
        <td className="py-1 ps-2.5 pe-1 align-middle"><button type="button" aria-expanded={open} aria-controls={panelId}
          className="min-h-11 w-full py-1 text-start focus-visible:ring-2 focus-visible:ring-gold"
          onClick={event => { event.stopPropagation(); toggle(item.id, event.currentTarget); }}>{gridName}</button></td>
        <td className="px-1 py-1 align-middle">{statusPill}</td>
        <td className="px-1 py-1 align-middle">{agency}</td>
        <td className="px-1 py-1 align-middle text-xs tabular-nums text-ink-soft" title={item.expiresOn || undefined}>
          {item.expiresOn ? <span className={`whitespace-nowrap ${expired ? 'font-semibold text-bad' : expiring ? 'font-semibold text-warn' : 'text-ink-soft'}`}>{shortGridDate(item.expiresOn)}</span> : '—'}
        </td>
        <td className="py-1 ps-0 pe-1 align-middle" onClick={event => event.stopPropagation()}>{menuButton}</td>
      </tr>
      <tr id={panelId} hidden={!open}><td colSpan={5} className="space-y-2 border-b border-line bg-paper p-3">
        {open && <>
          {subtitle && <p dir="auto" className="break-words text-xs text-ink-soft">{subtitle}</p>}
          <div className="flex flex-wrap items-center gap-1.5">{fullExpiry}{extra}{files}{menu}</div>
          {details?.(item)}{letterPanel}
        </>}
      </td></tr>
    </React.Fragment>;
    return <li key={item.id} className={`space-y-1.5 rounded-xl border border-line bg-surface p-3 tactile-1 ${noCert || expired ? 'border-s-4 border-s-bad' : expiring ? 'border-s-4 border-s-warn' : ''}`}>
      <div className="flex items-start justify-between gap-2"><div className="min-w-0 flex-1 pt-0.5">{cardName}</div>{menu && <div className="-my-1.5 -me-1.5">{menuButton}</div>}</div>
      <div className="flex flex-wrap items-center gap-1.5">{statusPill}{agency}{fullExpiry}{files}{extra}</div>
      {details?.(item)}
      {menu && <div id={panelId} hidden={!open} className={open ? 'flex flex-wrap gap-2 border-t border-line pt-2' : undefined}>{open && menu}</div>}
      {letterPanel}
    </li>;
  }

  return <div className="space-y-2" data-escape-disclosure={!!(expanded || letter)} onKeyDown={event => {
    if (event.key === 'Escape' && (expanded || letter) &&
      (event.target as HTMLElement).closest('[role="dialog"]') === (event.currentTarget as HTMLElement).closest('[role="dialog"]')) {
      event.stopPropagation();
      const controls = Array.from((event.currentTarget as HTMLDivElement).querySelectorAll<HTMLElement>('[aria-expanded="true"]'));
      const target = event.target as HTMLElement;
      const trigger = controls.find(control => document.getElementById(control.getAttribute('aria-controls') || '')?.contains(target));
      const owner = actionTrigger.current;
      const ownerPanel = owner && document.getElementById(owner.getAttribute('aria-controls') || '');
      (ownerPanel?.contains(target) ? owner : trigger)?.focus();
      setExpanded(null);
      setLetter(null);
    }
  }}>
    <div className="flex items-center gap-2">
      {renderSearchField({ className: 'min-w-0 flex-1', 'aria-label': `Search ${label}`, placeholder: `Search ${label}…`, value: query, onChange: event => setQuery(event.target.value) })}
      <div role="group" aria-label="Catalog view" className="inline-flex shrink-0 rounded-xl border border-line bg-sunken p-0.5">
        {(['Cards', 'Grid'] as const).map(key => <button key={key} type="button"
          className="pressable min-h-11 rounded-lg px-2.5 text-xs font-semibold text-ink-soft transition-colors focus-visible:ring-2 focus-visible:ring-gold aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:tactile-1"
          aria-pressed={view === key}
          onClick={() => { setView(key); setExpanded(null); setLetter(null); }}>{key}</button>)}
      </div>
    </div>
    <div role="group" aria-label="Item filters" className="-my-1 flex items-center gap-1.5 overflow-x-auto">
      {filters.filter(key => key !== 'Certs' || showCerts).map(key => renderFilterPill({
        key, label: `${key} (${counts[key]})`, active: activeFilter === key,
        tone: key === 'No cert' ? 'bad' : key === 'Expiring' ? 'warn' : 'default',
        onClick: () => setFilter(key),
      }))}
    </div>
    {!shown.length ? <p role="status" className="text-sm text-ink-soft">{items.length ? `No matching ${label}.` : `No ${label} listed for this company.`}</p> :
      view === 'Cards' ? <ul className="space-y-2">{shown.map(renderRow)}</ul> :
        <div className="max-h-[65dvh] overflow-x-auto overflow-y-auto rounded-xl border border-line bg-surface tactile-1">
          <table className="w-full table-fixed text-start text-xs">
            <colgroup>
              <col />
              <col className="w-[58px]" />
              <col className="w-[64px]" />
              <col className="w-[68px]" />
              <col className="w-11" />
            </colgroup>
            <thead className="sticky top-0 bg-sunken">
              <tr className="border-b border-line text-ink-soft">
                <th scope="col" className="py-2 ps-2.5 pe-1 text-start font-semibold">Item</th>
                <th scope="col" className="px-1 py-2 text-start font-semibold">Status</th>
                <th scope="col" className="px-1 py-2 text-start font-semibold">Agency</th>
                <th scope="col" className="px-1 py-2 text-start font-semibold">Exp</th>
                <th scope="col" className="py-2 ps-0 pe-1 text-center font-semibold">⋯</th>
              </tr>
            </thead>
            <tbody>{shown.map(renderRow)}</tbody>
          </table>
        </div>}
  </div>;
}
