import { PlaceInfoCard } from './PlaceInfoCard';
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { calendarDate, displayDate } from '../lib/visitSchedule';
import { apiFetch, sessionCredentialKey } from '../lib/api';
import { renderFilterPill, renderSearchField, renderSegmentedTabs, dueAccent, dueRank, kosherTone, matchesFields, pill } from './FactoryItemsCatalog';
import { ANSWER_PHOTO_MAX_CHARS } from './TaskAnswerPhoto';
import { withOutboxLock, acceptReport, buildPayload, draftKey, markLabels, newDraft, queueReport, readOutbox, removeOutbox, restoreDraft, retryDue, retryResult, saveDraft, setMark, storeOutbox, visitCounts, visitScope, type ItemSnapshot, type DraftEditor, type Factory, type FactoryList, type Kind, type Mark, type MarkStatus, type OffListItem, type OutboxEntry, type SentReport, type VisitDraft, type VisitItem } from '../lib/inspectionVisit';

export const visitButton = 'pressable min-h-11 rounded-lg border border-line-control bg-surface px-3 py-2 text-base font-semibold text-ink focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50';
const primary = 'pressable min-h-12 w-full rounded-xl bg-gold-deep px-4 py-3 text-base font-semibold text-paper disabled:opacity-50';
const input = 'min-h-11 w-full rounded-lg border border-line-control bg-sunken p-3 text-base text-ink focus-visible:ring-2 focus-visible:ring-gold';
export const visitTime = (time: string, timeZone: string) => time ? new Intl.DateTimeFormat(undefined, { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time)) : '—';
export function VisitCounts({ counts }: { counts: ReturnType<typeof visitCounts> }) {
  return <p className="text-base text-ink-soft tabular-nums">Checked: {counts.checked} · No longer used by the company: {counts.not_used} · Alerts: {counts.alert} · Off-list items: {counts.offList}</p>;
}
const markButton = 'pressable flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50';
const markIdle = 'border-line-control bg-surface text-ink';
const checklistLabels: Record<MarkStatus, string> = { checked: 'Checked', not_used: 'Not used', alert: 'Alert' };
const markAccent: Record<MarkStatus, string> = { checked: 'border-s-ok', not_used: 'border-s-warn', alert: 'border-s-bad' };
const markFill: Record<MarkStatus, string> = { checked: 'border-ok bg-ok', not_used: 'border-ink-soft bg-ink-soft', alert: 'border-bad bg-bad' };
export function SourceText({ item, kind }: { item: ItemSnapshot; kind?: Kind }) {
  const dpm = item.dpm === 'dairy_equipment' ? 'DE' : item.dpm ? item.dpm[0].toUpperCase() + item.dpm.slice(1) : '';
  const rawStatus = item.statusRaw?.trim() || '';
  const sameStatus = !!dpm && !!rawStatus && (
    rawStatus.toLowerCase() === dpm.toLowerCase() ||
    (item.dpm === 'dairy_equipment' && /^(d\.?e\.?|dairy[\s_-]+equipment)$/i.test(rawStatus))
  );
  const hasBadges = !!(item.agency || dpm || (rawStatus && !sameStatus) || item.group1);
  return <div className="space-y-1">
    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
      <p dir="auto" className="min-w-[min(100%,11rem)] flex-1 whitespace-pre-wrap break-words text-[15px] font-bold leading-snug">{item.name}</p>
      {hasBadges && <div className="flex max-w-full flex-wrap items-center gap-1">
        {item.agency && <span dir="auto" className={`${pill} bg-gold-wash text-gold-ink`}>{item.agency}</span>}
        {dpm && <span dir="auto" className={`${pill} ${kosherTone(item.dpm || dpm)}`}>{dpm}</span>}
        {rawStatus && !sameStatus && <span dir="auto" className={`${pill} ${dpm ? 'bg-sunken text-ink-soft' : kosherTone(rawStatus)}`}>{item.statusRaw}</span>}
        {item.group1 && <span className={`${pill} bg-sunken text-ink-soft`}>Group 1</span>}
      </div>}
    </div>
    {(item.brand || (kind === 'product' && item.code)) && <p className="flex flex-wrap items-center gap-x-2 text-sm leading-snug text-ink-soft">{item.brand && <span dir="auto" className="whitespace-pre-wrap break-words">{item.brand}</span>}{kind === 'product' && item.code && <span dir="auto" className="whitespace-pre-wrap break-words font-mono text-xs">{item.code}</span>}</p>}
    {(item.certificationRaw || (kind !== 'product' && item.code)) && <div className="flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
      {item.certificationRaw && <span dir="auto" className="whitespace-pre-wrap break-words">{item.certificationRaw}</span>}
      {kind !== 'product' && item.code && <span dir="auto" className="whitespace-pre-wrap break-words font-mono">{item.code}</span>}
    </div>}
  </div>;
}
const visitDialogs: object[] = [];
/** Only the top dialog contains focus; nested sheets restore it to their opener. */
export function useVisitFocus(onClose: () => void, enabled = true) {
  const root = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!enabled) return;
    const token = {}; visitDialogs.push(token);
    const top = () => visitDialogs.at(-1) === token;
    const previous = document.activeElement as HTMLElement | null;
    const controls = () => Array.from<HTMLElement>(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not([role="tab"][tabindex="-1"]), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), summary, a[href]') || []).filter(control => !control.closest?.('[hidden], [inert]'));
    controls()[0]?.focus();
    const key = (event: KeyboardEvent) => {
      if (!top()) return;
      if (event.key === 'Escape') {
        const target = event.target as Element | null;
        const disclosure = target?.closest?.('[data-escape-disclosure="true"]');
        if (disclosure?.closest('[role="dialog"]') === root.current) return;
        const dialog = target?.closest?.('[role="dialog"]');
        if (dialog && dialog !== root.current) return;
        event.preventDefault();
        event.stopPropagation();
        close.current();
      }
      if (event.key === 'Tab') {
        const buttons = controls(), first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const focus = (event: FocusEvent) => { if (top() && !root.current?.contains(event.target as Node)) controls()[0]?.focus(); };
    document.addEventListener('keydown', key, true); document.addEventListener('focusin', focus);
    return () => { visitDialogs.splice(visitDialogs.indexOf(token), 1); document.removeEventListener('keydown', key, true); document.removeEventListener('focusin', focus); if (previous?.isConnected) previous.focus(); };
  }, [enabled]);
  return root;
}
/** Shared accessible sheet. */
export function VisitSheet({ title, onClose, children }: { title: string; onClose(): void; children: React.ReactNode }) {
  const root = useVisitFocus(onClose);
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim"><div ref={root} role="dialog" aria-modal="true" aria-label={title} className="max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-t-2xl bg-surface p-4 text-ink tactile-4"><div className="flex items-center gap-4"><h2 className="min-w-0 flex-1 break-words text-2xl font-semibold">{title}</h2><button type="button" className={`${visitButton} h-11 w-11 shrink-0 px-0`} aria-label="Close" onClick={onClose}>×</button></div>{children}</div></div>;
}
const withoutHttpResponse = (error: unknown) => error instanceof Error && !('status' in error);
export async function visitRequest(path: string, options?: RequestInit) {
  const response = await apiFetch(path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error || `Request failed (${response.status}).`), { status: response.status });
  return body;
}
const changed = () => window.dispatchEvent(new Event('inspection-outbox'));

/** Mounted while signed in, even when the visit screen is closed. Scoped to this membership. */
export function VisitOutbox({ userId, agencyId }: { key?: string; userId: string; agencyId: string }) {
  const scope = visitScope(userId, agencyId);
  useEffect(() => {
    let active = true;
    let running = false, again = false;
    const controller = new AbortController();
    const run = async () => {
      if (!active) return;
      if (running) { again = true; return; }
      running = true;
      const credential = sessionCredentialKey();
      const sameCredential = () => { const same = sessionCredentialKey() === credential; if (!same) again = true; return same; };
      try {
        if (!readOutbox(localStorage, scope).some(entry => retryDue(entry, Date.now()))) return;
        await withOutboxLock(localStorage, scope, async () => {
          // Verify the live cookie/token belongs to this membership before sending its bytes.
          const me = await apiFetch('/api/auth/me', { cache: 'no-store', signal: controller.signal });
          const identity = await me.json();
          if (!me.ok || identity.kiosk || identity.user?.id !== userId || identity.user?.agencyId !== agencyId || !active || !sameCredential()) return;
          for (const entry of readOutbox(localStorage, scope)) {
            if (!active || !sameCredential()) break;
            if (!retryDue(entry, Date.now())) continue;
            storeOutbox(localStorage, scope, { ...entry, sending: true }); changed();
            const timeout = new AbortController();
            const abort = () => timeout.abort();
            controller.signal.addEventListener('abort', abort);
            const timer = setTimeout(abort, 25_000);
            try {
              const response = await apiFetch('/api/visits/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry.draft), signal: timeout.signal });
              const body = await response.json().catch(() => ({}));
              if (!active || !sameCredential()) break;
              if (response.status === 200 || response.status === 201) acceptReport(localStorage, scope, entry, body);
              else storeOutbox(localStorage, scope, retryResult(entry, response.status, body.error || `Request failed (${response.status}).`, Date.now()));
            } catch (error) {
              if (active && sameCredential()) storeOutbox(localStorage, scope, retryResult(entry, 0, error instanceof Error ? error.message : 'Connection unavailable.', Date.now()));
            } finally {
              clearTimeout(timer); controller.signal.removeEventListener('abort', abort);
              const current = readOutbox(localStorage, scope).find(row => row.draft.clientReportId === entry.draft.clientReportId);
              if (current?.sending) storeOutbox(localStorage, scope, { ...current, sending: false });
              changed();
            }
            changed();
          }
        });
      } catch { if (active) window.dispatchEvent(new Event('inspection-storage-error')); }
      finally { running = false; if (again && active) { again = false; void run(); } }
    };
    void run();
    const trigger = () => { void run(); };
    window.addEventListener('online', trigger); window.addEventListener('focus', trigger); window.addEventListener('inspection-send', trigger);
    const timer = setInterval(trigger, 60_000);
    return () => { active = false; controller.abort(); clearInterval(timer); window.removeEventListener('online', trigger); window.removeEventListener('focus', trigger); window.removeEventListener('inspection-send', trigger); };
  }, [scope]);
  return null;
}
/** Reports target one quarter of the shared total per photo; step down for busy images. */
export function compressReportPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onerror = () => reject(Error('read'));
    reader.onload = () => {
      const image = new Image(); image.onerror = () => reject(Error('decode'));
      image.onload = () => {
        let value = '';
        for (const [edge, quality] of [[1280, 0.7], [1024, 0.65], [800, 0.6], [640, 0.5], [480, 0.45]]) {
          const canvas = document.createElement('canvas'), scale = Math.min(1, edge / Math.max(image.width, image.height));
          canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
          canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
          value = canvas.toDataURL('image/jpeg', quality);
          if (value.length <= 225_000) break;
        }
        resolve(value);
      };
      image.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
function PhotoField({ photo, onChange, onBusy }: { photo?: string; onChange(photo?: string): void; onBusy(busy: boolean): void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  return <div className="space-y-2"><label className="block text-base">Optional photo<input aria-label="Optional photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className={`${input} block`} onChange={async event => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    setBusy(true); onBusy(true); setError('');
    try { const value = await compressReportPhoto(file); if (value.length > ANSWER_PHOTO_MAX_CHARS) throw new Error('Choose a smaller photo.'); if (alive.current) onChange(value); }
    catch { if (alive.current) setError('The photo could not be added. Choose a smaller photo and try again.'); }
    finally { if (alive.current) { setBusy(false); onBusy(false); } }
  }} /></label>{busy && <p role="status">Preparing photo…</p>}{error && <p role="alert">{error}</p>}{photo && <><img src={photo} alt="Attached photo" className="max-h-48 rounded-lg" /><button type="button" className={visitButton} onClick={() => onChange(undefined)}>Remove photo</button></>}</div>;
}
export function ItemSheet({ initial: row, alert, onSave, onChange, onClose }: { initial: OffListItem; alert: boolean; onSave(row: OffListItem): string | void; onChange(row: OffListItem): void; onClose(): void }) {
  const [busy, setBusy] = useState(false);
  const setRow = onChange;
  const [error, setError] = useState('');
  return <VisitSheet title={alert ? 'Alert' : 'Item not on the list'} onClose={onClose}><form className="space-y-4" onSubmit={event => { event.preventDefault(); if (!alert && !row.name.trim()) { setError('Add an item name.'); return; } if (alert && !row.note?.trim() && !row.photo) { setError('An Alert needs a note or photo.'); return; } const failure = onSave(row); if (failure) setError(failure); }}>
    {!alert && <><label className="block">Name<input name="off-list-name" required maxLength={200} className={input} value={row.name} onChange={e => setRow({ ...row, name: e.target.value })} /></label><label className="block">Brand (optional)<input maxLength={200} className={input} value={row.brand || ''} onChange={e => setRow({ ...row, brand: e.target.value })} /></label></>}
    <label className="block">{alert ? 'Note (required unless you add a photo)' : 'Note (optional)'}<textarea name="item-note" maxLength={1000} className={input} value={row.note || ''} onChange={e => setRow({ ...row, note: e.target.value })} /></label><PhotoField onBusy={setBusy} photo={row.photo} onChange={photo => setRow({ ...row, photo })} />{error && <p role="alert" className="text-bad">{error}</p>}<button disabled={busy} className={primary} type="submit">Save item</button></form></VisitSheet>;
}
const checklistFilters = ['All', 'Unchecked', 'Alerts', 'Checked'] as const;
type ChecklistFilter = typeof checklistFilters[number];
type VisitTab = 'ingredients' | 'products' | 'off-list';
type VisitFactory = Factory & { assigned?: boolean; nextDue?: string | null; status?: string; overdueDays?: number };
const pickerFilters = ['Assigned', 'Overdue', 'All'] as const;
type PickerFilter = typeof pickerFilters[number];
const markKey = (kind: Kind, id: string) => `${kind}:${id}`;

export function renderVisitDuePill({ row, today, unavailable, id }: {
  row?: Pick<VisitFactory, 'status' | 'nextDue' | 'overdueDays'>; today?: string; unavailable?: boolean; id?: string;
}) {
  const rank = dueRank(row, today);
  const label = rank === 0 ? (row?.overdueDays ? `Overdue ${row.overdueDays}d` : 'Due today') :
    row?.nextDue && today ? `Due ${displayDate(row.nextDue, today)}` : unavailable ? 'Schedule unavailable' : 'No schedule';
  const tone = rank === 0 ? 'bg-bad-bg text-bad' : rank === 1 ? 'bg-warn-bg text-warn' :
    row?.nextDue ? 'bg-ok-bg text-ok' : 'bg-sunken text-ink-soft';
  return <span id={id} title={row?.nextDue && today ? `Due ${displayDate(row.nextDue, today)}` : undefined} className={`${pill} shrink-0 font-medium ${tone}`}>{label}</span>;
}

function Finding({ note, photo, alt = 'Alert photo' }: { note?: string; photo?: string; alt?: string }) {
  return <>{note && <p dir="auto" className="whitespace-pre-wrap break-words">{note}</p>}
    {photo && <img src={photo} alt={alt} className="max-h-48 rounded-lg" />}</>;
}

interface ChecklistProps {
  kind: Kind; items: VisitItem[]; marks: Map<string, Mark>;
  onMark(kind: Kind, itemId: string, status: MarkStatus): void;
  onEdit(kind: Kind, itemId: string): void;
}

function useChecklistItems({ kind, items, marks, onMark, onEdit, query, filter, setQuery, setFilter, searchName }: ChecklistProps & {
  query: string; filter: ChecklistFilter; setQuery(value: string): void; setFilter(value: ChecklistFilter): void; searchName?: string;
}) {
  const { shown, unchecked, alerts } = useMemo(() => {
    let unchecked = 0, alerts = 0;
    const needle = query.trim().toLocaleLowerCase();
    const shown = items.flatMap(item => {
      const mark = marks.get(markKey(kind, item.id));
      if (!mark) unchecked++;
      if (mark?.status === 'alert') alerts++;
      if (!matchesFields(needle, [item.name, item.brand, item.certificationRaw, item.code, item.statusRaw, item.agency, item.dpm])) return [];
      return filter === 'All' || filter === 'Unchecked' && !mark || filter === 'Alerts' && mark?.status === 'alert' ||
        filter === 'Checked' && mark?.status === 'checked' ? [{ item, mark }] : [];
    });
    return { shown, unchecked, alerts };
  }, [items, kind, marks, query, filter]);
  return <div className="space-y-2.5">
    {renderSearchField({ name: searchName || 'checklist-search', 'aria-label': 'Search checklist', placeholder: 'Search checklist…', value: query, onChange: event => setQuery(event.target.value) })}
    <div role="group" aria-label="Checklist filters" className="-my-1 flex items-center gap-1.5 overflow-x-auto">
      {checklistFilters.map(key => renderFilterPill({
        key, label: `${key}${key === 'Unchecked' ? ` (${unchecked})` : key === 'Alerts' ? ` (${alerts})` : ''}`,
        active: filter === key, tone: key === 'Alerts' ? 'bad' : 'default', onClick: () => setFilter(key),
      }))}
    </div>
    <ul className="space-y-2">{shown.map(({ item, mark }) => <li key={item.id}
      className={`space-y-2.5 rounded-xl border border-s-4 border-line bg-surface p-3 tactile-1 ${mark ? markAccent[mark.status] : 'border-s-line-strong'}`}>
      <SourceText item={item} kind={kind} />
      {mark?.status === 'alert' && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bad-bg px-2.5 py-1.5 text-xs text-bad">
        <div className="min-w-0 flex-1 space-y-1"><Finding note={mark.note} photo={mark.photo} /></div>
        <button type="button" className="pressable inline-flex min-h-11 shrink-0 items-center py-1.5 focus-visible:ring-2 focus-visible:ring-gold" onClick={() => onEdit(kind, item.id)}><span className="rounded-lg border border-bad/30 bg-surface px-2.5 py-1.5 text-xs font-semibold text-bad">Edit Alert</span></button>
      </div>}
      <div className="grid grid-cols-3 gap-1.5">{(Object.keys(checklistLabels) as MarkStatus[]).map(status => <button key={status}
        type="button" aria-pressed={mark?.status === status}
        className={mark?.status === status ? `${markButton} ${markFill[status]} text-paper` : `${markButton} ${markIdle}`}
        onClick={() => onMark(kind, item.id, status)}>{mark?.status === status && '✓ '}{checklistLabels[status]}</button>)}</div>
    </li>)}</ul>
    {!shown.length && <p role="status" className="text-sm text-ink-soft">{items.length ? 'No matching items.' : 'No items.'}</p>}
  </div>;
}

function ChecklistItems(props: Parameters<typeof useChecklistItems>[0]) {
  return useChecklistItems(props);
}

export function ItemSection({ title, draft, ...props }: Omit<ChecklistProps, 'marks'> & { title: string; draft: VisitDraft }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ChecklistFilter>('All');
  const marks = useMemo(() => new Map(draft.marks.map(mark => [markKey(mark.kind, mark.itemId), mark])), [draft.marks]);
  return <section className="space-y-3"><h3 className="text-xl font-semibold">{title}</h3>
    {useChecklistItems({ ...props, marks, query, filter, setQuery, setFilter, searchName: `search-${props.kind}` })}
  </section>;
}

function VisitProgress({ counts, total }: { counts: ReturnType<typeof visitCounts>; total: number }) {
  const marked = counts.checked + counts.not_used + counts.alert;
  const segments = [[counts.checked, 'bg-ok'], [counts.not_used, 'bg-warn'], [counts.alert, 'bg-bad']] as const;
  return <div className="space-y-1.5 rounded-xl border border-line bg-surface px-3 py-2 tactile-1">
    <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs tabular-nums">
      <span className="font-semibold text-ink">{marked} of {total} checked</span>
      <span className={counts.alert ? 'font-medium text-bad' : 'text-ink-soft'}>{counts.alert} {counts.alert === 1 ? 'alert' : 'alerts'} · {counts.offList} off-list</span>
    </div>
    <div role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={marked}
      className="flex h-2 overflow-hidden rounded-full bg-sunken">
      {segments.map(([value, tone]) => <span key={tone} className={tone} style={{ width: `${total ? value / total * 100 : 0}%` }} />)}
    </div>
  </div>;
}

function loadDraft(scope: string, companyId: string): VisitDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(scope, companyId)) || 'null');
    return saved?.companyId === companyId && Array.isArray(saved.marks) && Array.isArray(saved.offList) && typeof saved.clientReportId === 'string' ? saved : null;
  } catch { return null; }
}
interface Props { key?: string; userId: string; agencyId: string; timeZone: string; onClose(): void }
export function FactoryVisitScreen({ userId, agencyId, timeZone, onClose }: Props) {
  const root = useVisitFocus(close);
  const scope = visitScope(userId, agencyId);
  const [factories, setFactories] = useState<VisitFactory[] | null>(null);
  const [today, setToday] = useState(() => calendarDate(new Date().toISOString(), timeZone));
  const [query, setQuery] = useState(''); const [list, setList] = useState<FactoryList | null>(null);
  const [draft, setDraft] = useState<VisitDraft | null>(null);
  const [review, setReview] = useState(false); const [restored, setRestored] = useState(false); const [listChanged, setListChanged] = useState(false);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<OutboxEntry[]>([]);
  const [sent, setSent] = useState<SentReport | null>(null);
  const [sheet, setSheet] = useState<DraftEditor | null>(null);
  const id = useId();
  const [pickerFilter, setPickerFilter] = useState<PickerFilter>('All');
  const [tab, setTab] = useState<VisitTab>('ingredients');
  const [itemQuery, setItemQuery] = useState('');
  const [itemFilter, setItemFilter] = useState<ChecklistFilter>('All');
  const [infoOpen, setInfoOpen] = useState(false);
  const [showReviewed, setShowReviewed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const factoryOpener = useRef<HTMLButtonElement | null>(null);
  const pendingNote = useRef<VisitDraft | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [noteDirty, setNoteDirty] = useState(false);
  const [draftSaved, setDraftSaved] = useState(true);
  const generation = useRef(0);
  const draftRef = useRef(draft); draftRef.current = draft;
  const update = (next: VisitDraft) => {
    try { buildPayload(next, ANSWER_PHOTO_MAX_CHARS); saveDraft(localStorage, scope, next); setDraft(next); setDraftSaved(true); setError(''); return true; }
    catch (e) { setDraftSaved(false); setError(e instanceof Error ? e.message : 'The draft could not be saved on this phone.'); return false; }
  };
  function flushNote() {
    clearTimeout(noteTimer.current);
    if (!pendingNote.current) return true;
    if (!update(pendingNote.current)) return false;
    pendingNote.current = null;
    setNoteDirty(false);
    return true;
  }
  function close() {
    if (flushNote()) onClose();
  }
  const changeNote = (note: string) => {
    if (!draft) return;
    const next = { ...draft, note };
    pendingNote.current = next;
    setDraft(next);
    setNoteDirty(true);
    setDraftSaved(false);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(flushNote, 250);
  };
  useEffect(() => {
    const persist = () => {
      clearTimeout(noteTimer.current);
      if (pendingNote.current) {
        try {
          const next = pendingNote.current;
          buildPayload(next, ANSWER_PHOTO_MAX_CHARS);
          saveDraft(localStorage, scope, next);
          pendingNote.current = null;
        } catch { window.dispatchEvent(new Event('inspection-storage-error')); }
      }
    };
    const pageHide = () => { flushNote(); };
    window.addEventListener('pagehide', pageHide);
    return () => { window.removeEventListener('pagehide', pageHide); persist(); };
  }, [scope]);
  useLayoutEffect(() => {
    if (!root.current) return;
    root.current.scrollTop = 0;
    if (!list && !sent) {
      const opener = factoryOpener.current;
      const companyButton = opener?.isConnected ? opener : Array.from((root.current as HTMLDivElement).querySelectorAll<HTMLButtonElement>('[data-visit-factory]'))
        .find(button => button.dataset.visitFactory === opener?.dataset.visitFactory);
      (companyButton || root.current.querySelector<HTMLElement>('[aria-label="Close"]'))?.focus();
    } else if (!sheet) heading.current?.focus();
  }, [list, review, sent]);
  const marksByKey = useMemo(() => new Map((draft?.marks ?? []).map(mark => [markKey(mark.kind, mark.itemId), mark])), [draft?.marks]);
  const activeItems = useMemo(() => {
    const items = new Map<string, VisitItem>();
    for (const item of list?.ingredients ?? []) items.set(markKey('ingredient', item.id), item);
    for (const item of list?.products ?? []) items.set(markKey('product', item.id), item);
    return items;
  }, [list]);
  const activeItemIds = useMemo(() => new Set(activeItems.keys()), [activeItems]);
  const findings = useMemo(() => {
    const alert: Mark[] = [], reviewed: Mark[] = [], removed: Mark[] = [];
    for (const mark of draft?.marks ?? []) {
      if (!activeItemIds.has(markKey(mark.kind, mark.itemId))) removed.push(mark);
      (mark.status === 'alert' ? alert : reviewed).push(mark);
    }
    return { alert, reviewed, removed };
  }, [draft?.marks, activeItemIds]);
  const counts = useMemo(() => draft ? visitCounts(draft) : { checked: 0, not_used: 0, alert: 0, offList: 0 }, [draft?.marks, draft?.offList]);
  const pickerRows = useMemo(() => {
    const queuedCompanies = new Set(entries.filter(entry => !entry.sent).map(entry => entry.draft.companyId));
    return (factories ?? []).map(factory => {
      const saved = loadDraft(scope, factory.id);
      const queued = queuedCompanies.has(factory.id);
      return { factory, summary: saved && !queued ? visitCounts(saved) : null, rank: dueRank(factory, today) };
    }).sort((a, b) => Number(!!b.summary) - Number(!!a.summary) || a.rank - b.rank ||
      (a.rank === 0 ? (b.factory.overdueDays ?? 0) - (a.factory.overdueDays ?? 0) : 0) ||
      a.factory.name.localeCompare(b.factory.name));
  }, [factories, today, scope, list, entries]);
  const pickerCounts = useMemo(() => ({
    All: pickerRows.length,
    Assigned: pickerRows.filter(row => row.factory.assigned).length,
    Overdue: pickerRows.filter(row => row.rank === 0).length,
  }), [pickerRows]);
  const showAssignedFilter = pickerCounts.Assigned > 0 && pickerCounts.Assigned < pickerCounts.All;
  const activePickerFilter = pickerFilter === 'Assigned' && !showAssignedFilter ? 'All' : pickerFilter;
  useEffect(() => {
    if (pickerFilter === 'Assigned' && !showAssignedFilter) setPickerFilter('All');
  }, [pickerFilter, showAssignedFilter]);
  const visibleFactories = useMemo(() => pickerRows.filter(({ factory, rank }) =>
    (activePickerFilter === 'All' || activePickerFilter === 'Assigned' && !!factory.assigned || activePickerFilter === 'Overdue' && rank === 0) &&
    matchesFields(query.trim().toLocaleLowerCase(), [factory.name, factory.brand, factory.plant])), [pickerRows, activePickerFilter, query]);
  useEffect(() => {
    let active = true;
    const savedFactories: Factory[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(`${scope}:draft:`)) try { const saved = JSON.parse(localStorage.getItem(key)!); if (saved.factorySnapshot) { const snapshot: FactoryList = saved.factorySnapshot; savedFactories.push({ ...snapshot.company, ingredientCount: snapshot.ingredients.length, productCount: snapshot.products.length }); } } catch { /* Other drafts remain available. */ }
    }
    void visitRequest('/api/visits/factories').then(body => {
      if (active) { setFactories(body.companies); setToday(body.today ?? calendarDate(new Date().toISOString(), timeZone)); }
    }).catch(e => {
      if (!active) return;
      setFactories(withoutHttpResponse(e) ? savedFactories : []);
      setError(e.message);
    });
    const sync = () => {
      try {
        const next = readOutbox(localStorage, scope); setEntries(next);
        const receipt = next.find(entry => entry.draft.clientReportId === draftRef.current?.clientReportId && entry.sent);
        if (receipt?.sent) { setSent(receipt.sent); setDraft(null); setList(null); }
      } catch { setError('The saved reports could not be opened on this phone.'); }
    };
    const storageError = () => setError('Reports could not be saved on this phone. Keep this screen open and try again.');
    sync(); window.addEventListener('inspection-outbox', sync); window.addEventListener('storage', sync); window.addEventListener('inspection-storage-error', storageError);
    return () => { active = false; generation.current++; window.removeEventListener('inspection-outbox', sync); window.removeEventListener('storage', sync); window.removeEventListener('inspection-storage-error', storageError); };
  }, [scope]);
  const open = async (companyId: string) => {
    const request = ++generation.current; setLoading(true); setError('');
    try {
      let next: FactoryList;
      try { next = await visitRequest(`/api/visits/factories/${encodeURIComponent(companyId)}`); }
      catch (error) {
        if (!withoutHttpResponse(error)) throw error;
        const saved = loadDraft(scope, companyId);
        if (!saved?.factorySnapshot) throw error;
        next = saved.factorySnapshot;
      }
      if (generation.current !== request) return;
      const saved = restoreDraft(localStorage, scope, next);
      const value = saved?.draft || newDraft(next, crypto.randomUUID(), new Date().toISOString());
      saveDraft(localStorage, scope, value); setList(next); setDraft(value); setRestored(!!saved); setListChanged(!!saved?.listChanged); setReview(false); setSent(null); setSheet(value.editor || null);
      setTab('ingredients'); setItemQuery(''); setItemFilter('All'); setInfoOpen(false); setShowReviewed(false); setDraftSaved(true); setNoteDirty(false);
    } catch (e) { if (generation.current === request) setError(e instanceof Error ? e.message : 'Could not open the factory.'); }
    finally { if (generation.current === request) setLoading(false); }
  };
  const pending = entries.find(entry => entry.draft.clientReportId === draft?.clientReportId && !entry.sent);
  const waiting = entries.filter(entry => !entry.sent);
  const editSheet = (editor: DraftEditor | null) => {
    if (!draftRef.current || !flushNote()) return;
    const next = { ...draftRef.current, editor: editor || undefined };
    try { saveDraft(localStorage, scope, next); setDraft(next); setDraftSaved(true); setSheet(editor); }
    catch { setDraftSaved(false); setError('The draft could not be saved on this phone.'); }
  };
  const editAlert = (kind: Kind, itemId: string) => {
    const previous = marksByKey.get(markKey(kind, itemId));
    editSheet({ kind, itemId, initial: { name: '', note: previous?.note || '', photo: previous?.photo } });
  };
  const mark = (kind: Kind, itemId: string, status: MarkStatus) => {
    if (!draft || pending) return;
    const previous = marksByKey.get(markKey(kind, itemId));
    if (previous?.status === status) update(setMark(draft, kind, itemId, null));
    else if (status === 'alert') editSheet({ kind, itemId, initial: { name: '', note: '', photo: undefined } });
    else update(setMark(draft, kind, itemId, { status }));
  };
  const send = () => {
    if (!draft || pending || !flushNote()) return;
    try { queueReport(localStorage, scope, buildPayload(draft, ANSWER_PHOTO_MAX_CHARS)); setEntries(readOutbox(localStorage, scope)); setError(''); changed(); window.dispatchEvent(new Event('inspection-send')); }
    catch (e) { setError(e instanceof Error ? e.message : 'The report could not be saved on this phone.'); }
  };
  const edit = (entry: OutboxEntry) => { const current = readOutbox(localStorage, scope).find(row => row.draft.clientReportId === entry.draft.clientReportId); if (!current?.stopped || current.sending) return; removeOutbox(localStorage, scope, entry.draft.clientReportId); setEntries(readOutbox(localStorage, scope)); setReview(false); changed(); };
  const changeReview = (next: boolean) => { if (flushNote()) setReview(next); };
  const back = () => {
    if (!flushNote()) return;
    setList(null); setDraft(null); setSent(null); setReview(false); setSheet(null);
  };
  const activeCounts = useMemo(() => {
    const marks = (draft?.marks ?? []).filter(mark => activeItemIds.has(markKey(mark.kind, mark.itemId)));
    return visitCounts({ marks, offList: draft?.offList ?? [] });
  }, [draft?.marks, draft?.offList, activeItemIds]);
  const offList = draft?.offList.map((row, index) => ({ row, index })).filter(({ row }) =>
    review || matchesFields(itemQuery.trim().toLocaleLowerCase(), [row.name, row.brand, row.note])) ?? [];
  const renderOffList = () => offList.map(({ row, index }) => <div key={index} className="space-y-1.5 rounded-xl border border-line bg-surface p-3 tactile-1">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <p dir="auto" className="break-words text-[15px] font-bold leading-snug">{row.name}</p>
        {row.brand && <p dir="auto" className="break-words text-xs text-ink-soft">{row.brand}</p>}
      </div>
      <div className="-my-1.5 flex shrink-0 items-center gap-1.5">
        <button type="button" className="pressable inline-flex min-h-11 items-center py-1.5 focus-visible:ring-2 focus-visible:ring-gold" onClick={() => editSheet({ index, initial: row })}><span className="rounded-lg border border-line-control bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink">Edit item</span></button>
        <button type="button" className="pressable inline-flex min-h-11 items-center py-1.5 focus-visible:ring-2 focus-visible:ring-gold" onClick={() => draft && flushNote() && update({ ...draft, offList: draft.offList.filter((_, i) => i !== index) })}><span className="rounded-lg border border-line bg-sunken px-2.5 py-1.5 text-xs font-semibold text-ink-soft">Remove item</span></button>
      </div>
    </div>
    {(row.note || row.photo) && <div className="text-sm text-ink-soft"><Finding note={row.note} photo={row.photo} alt="Off-list item photo" /></div>}
  </div>);
  const renderFinding = (mark: Mark) => {
    const key = markKey(mark.kind, mark.itemId), current = activeItems.get(key);
    const item = mark.item ? { ...current, ...mark.item } : current;
    const tone = mark.status === 'alert' ? 'bg-bad-bg text-bad' : mark.status === 'checked' ? 'bg-ok-bg text-ok' : 'bg-sunken text-ink-soft';
    return <div key={key} className={`space-y-2 rounded-xl border border-s-4 border-line bg-surface p-3 tactile-1 ${markAccent[mark.status]}`}>
      {item ? <SourceText item={item} kind={mark.kind} /> : <p dir="auto" className="text-sm font-semibold">{mark.itemId}</p>}
      {!current && <p className="text-xs text-ink-soft">No longer on the current list</p>}
      {(mark.note || mark.photo) && <div className="text-sm text-ink-soft"><Finding note={mark.note} photo={mark.photo} /></div>}
      <div className="-mb-1 flex flex-wrap items-center justify-between gap-2">
        <span className={`${pill} ${tone}`}>{checklistLabels[mark.status]}</span>
        {mark.status === 'alert' && <button className="pressable inline-flex min-h-11 items-center py-1.5 focus-visible:ring-2 focus-visible:ring-gold" type="button" onClick={() => editAlert(mark.kind, mark.itemId)}><span className="rounded-lg border border-line-control bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink">Edit Alert</span></button>}
      </div>
    </div>;
  };
  return <div ref={root} role="dialog" aria-modal="true" aria-label="Factory visit" className="fixed inset-0 z-50 overflow-y-auto bg-paper text-ink">
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-28">
      {(!list || !draft || sent) && <header className="flex items-center gap-3 pt-4">
        <button type="button" aria-label="Close" className={`${visitButton} h-11 w-11 px-0`} onClick={close}>×</button>
        <h2 className="text-2xl font-semibold">Factory visit</h2>
      </header>}
      {sent ? <section className="space-y-4">
        <h3 ref={heading} tabIndex={-1} className="text-2xl font-semibold">We got it</h3>
        <p>{visitTime(sent.report.submittedAt, timeZone)}</p><VisitCounts counts={sent.report.counts} />
        {sent.fee !== null && <p>Your fee for this visit: {new Intl.NumberFormat(undefined, { style: 'currency', currency: sent.fee.currency }).format(sent.fee.amount)}</p>}
        <button type="button" className={visitButton} onClick={back}>Back to factories</button>
      </section> : list && draft ? <>
        <header className="sticky top-0 z-20 -mx-4 space-y-2 border-b border-line bg-paper px-4 pt-2.5 pb-2.5">
          <div className="flex items-center gap-2.5">
            <button type="button" aria-label="Back to factories" className={`${visitButton} flex h-11 w-11 min-h-11 shrink-0 items-center justify-center rounded-xl px-0`} onClick={back}>‹</button>
            <div className="min-w-0 flex-1">
              <h3 ref={review && !pending ? undefined : heading} tabIndex={-1} dir="auto" className="truncate text-lg font-bold leading-tight">{list.company.name}</h3>
              <div className="-my-2 flex items-center gap-1 whitespace-nowrap text-xs text-ink-soft">
                <span className="min-w-0 truncate">{list.refreshedAt ? `List updated ${visitTime(list.refreshedAt, timeZone)}` : list.backupTakenAt ?
                  `Saved copy from ${visitTime(list.backupTakenAt, timeZone)}` : 'Saved copy on this phone'}</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <button type="button" className="inline-flex min-h-11 shrink-0 items-center px-1 font-semibold text-gold-deep focus-visible:ring-2 focus-visible:ring-gold"
                  aria-expanded={infoOpen} aria-controls={`${id}-info`} onClick={() => setInfoOpen(!infoOpen)}>Info {infoOpen ? '▾' : '›'}</button>
              </div>
            </div>
            {draftSaved && !noteDirty && !error ? <span className={`${pill} shrink-0 bg-ok-bg text-ok`}>Saved</span> : !draftSaved && error ? <span className={`${pill} shrink-0 bg-bad-bg text-bad`}>Not saved</span> : null}
          </div>
          {!pending && !review && <>
            <VisitProgress counts={activeCounts} total={activeItems.size} />
            {renderSegmentedTabs({ id, label: "Visit checklist", selected: tab, onSelect: key => { setTab(key); if (root.current) root.current.scrollTop = 0; }, tabs: [
              { key: 'ingredients', label: `Ingredients (${list.ingredients.length})` },
              { key: 'products', label: `Products (${list.products.length})` },
              { key: 'off-list', label: `Off-list (${counts.offList + findings.removed.length})` },
            ] })}
          </>}
        </header>
        {/* Keep place info mounted outside the sticky header so expanding it never obscures the checklist on short screens. */}
        <div key={list.company.id} id={`${id}-info`} hidden={!infoOpen}><PlaceInfoCard placeId={list.company.id} /></div>
        {!pending && !review && (['ingredients', 'products', 'off-list'] as const).filter(key => key !== tab).map(key =>
          <div key={key} role="tabpanel" id={`${id}-${key}`} aria-labelledby={`${id}-${key}-tab`} hidden />)}
        {error && <p role="alert" className="break-words text-bad">{error}</p>}
        {restored && <p className="text-sm text-ink-soft" role="status">Draft restored</p>}
        {listChanged && <p className="text-sm text-ink-soft" role="status">The list changed; all findings were kept.</p>}
        {pending ? <section className="space-y-4">
          <p role="status">{pending.sending ? 'Sending…' : pending.stopped ? pending.error : 'Saved on this phone — it will be sent automatically'}</p>
          {pending.stopped && !pending.sending && <button type="button" className={visitButton} onClick={() => edit(pending)}>Edit</button>}
          <VisitCounts counts={counts} />
        </section> : <>
          {review ? <section className="space-y-3.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 ref={heading} tabIndex={-1} className="text-lg font-bold">Review</h3>
              <button type="button" className="pressable min-h-11 rounded-lg border border-line-control bg-surface px-3 py-2 text-sm font-semibold text-ink focus-visible:ring-2 focus-visible:ring-gold" onClick={() => changeReview(false)}>Edit visit</button>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center">{(['checked', 'not_used', 'alert'] as const).map(status =>
              <div key={status} className="flex flex-col-reverse rounded-xl border border-line bg-surface px-2 py-2.5 tactile-1">
                <dt className="text-xs text-ink-soft">{status === 'alert' ? 'Alerts' : checklistLabels[status]}</dt>
                <dd className={`text-xl font-bold tabular-nums ${status === 'alert' ? 'text-bad' : status === 'checked' ? 'text-ok' : 'text-warn'}`}>{counts[status]}</dd>
              </div>)}</dl>
            <p className="text-xs text-ink-soft">{counts.offList} off-list</p>
            {!!findings.alert.length && <section className="space-y-2"><h4 className="text-base font-bold text-bad">Alerts ({counts.alert})</h4>{findings.alert.map(renderFinding)}</section>}
            {!!counts.offList && <section className="space-y-2"><h4 className="text-base font-bold">Off-list items ({counts.offList})</h4>{renderOffList()}</section>}
            {!!findings.reviewed.length && <section className="space-y-2">
              <button type="button" aria-expanded={showReviewed} aria-controls={`${id}-reviewed`} className="pressable flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-start text-sm font-semibold text-ink focus-visible:ring-2 focus-visible:ring-gold"
                onClick={() => setShowReviewed(!showReviewed)}><span>Checked ({counts.checked}) &amp; Not used ({counts.not_used})</span><span className="text-xs font-medium text-ink-soft">{showReviewed ? 'Hide list ▴' : 'Show list ▾'}</span></button>
              <div id={`${id}-reviewed`} hidden={!showReviewed} className="space-y-2">{showReviewed && findings.reviewed.map(renderFinding)}</div>
            </section>}
            <label className="block space-y-1 text-sm font-semibold">General visit note<textarea dir="auto" name="report-note" maxLength={4000} className="min-h-24 w-full rounded-xl border border-line-control bg-surface p-3 text-sm font-normal text-ink focus-visible:ring-2 focus-visible:ring-gold"
              value={draft.note} onBlur={flushNote} onChange={event => changeNote(event.target.value)} /></label>
          </section> : <section role="tabpanel" id={`${id}-${tab}`} aria-labelledby={`${id}-${tab}-tab`} className="space-y-2.5 pt-1">
            {tab === 'off-list' ? <>
              {renderSearchField({ name: 'checklist-search', 'aria-label': 'Search checklist', placeholder: 'Search checklist…', value: itemQuery, onChange: event => setItemQuery(event.target.value) })}
              {renderOffList()}{!offList.length && <p className="text-ink-soft">{counts.offList ? 'No matching off-list items.' : 'No off-list items.'}</p>}
              {!!findings.removed.length && <section className="space-y-2"><h4 className="text-xl font-semibold">No longer on the current list</h4>{findings.removed.map(renderFinding)}</section>}
            </> : <ChecklistItems kind={tab === 'ingredients' ? 'ingredient' : 'product'} items={list[tab]} marks={marksByKey} onMark={mark}
              onEdit={editAlert} query={itemQuery} filter={itemFilter} setQuery={setItemQuery} setFilter={setItemFilter} />}
          </section>}
          {!sheet && <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-2xl gap-2">
              {!review && <button type="button" className={`${visitButton} shrink-0`} onClick={() => editSheet({ initial: { name: '', brand: '', note: '' } })}>+ Off-list</button>}
              <button type="button" className={primary} onClick={review ? send : () => changeReview(true)}>{review ? 'Send report' : `Review & send (${draft.marks.length + counts.offList})`}</button>
            </div>
          </footer>}
        </>}
      </> : <section className="space-y-3">
        {!!waiting.length && <section className="space-y-2 rounded-xl border border-warn bg-warn-bg p-3">
          <p role="status" className="font-semibold text-warn">Waiting to send ({waiting.length})</p>
          {waiting.map(entry => <div key={entry.draft.clientReportId} className="flex flex-wrap items-center justify-between gap-2">
            <p dir="auto">{factories?.find(row => row.id === entry.draft.companyId)?.name || entry.draft.companyId}</p>
            {entry.stopped && <p role="alert">{entry.error}</p>}
            <button type="button" className={visitButton} onClick={() => void open(entry.draft.companyId)}>{entry.stopped ? 'Edit report' : 'View waiting report'}</button>
          </div>)}
        </section>}
        {entries.filter(entry => entry.sent).map(entry => <button key={entry.draft.clientReportId} className={visitButton} type="button" onClick={() => setSent(entry.sent!)}>We got it · {entry.sent!.report.companyName} · {visitTime(entry.sent!.report.submittedAt, timeZone)}</button>)}
        {error && <p role="alert" className="break-words text-bad">{error}</p>}
        {renderSearchField({ name: 'factory-search', 'aria-label': 'Search factories', placeholder: 'Search factories…', value: query, onChange: event => setQuery(event.target.value) })}
        <div role="group" aria-label="Factory filters" className="-my-1 flex items-center gap-1.5 overflow-x-auto">
          {pickerFilters.filter(key => key !== 'Assigned' || showAssignedFilter).map(key =>
            renderFilterPill({
              key, label: `${key} (${pickerCounts[key]})`, active: activePickerFilter === key,
              tone: key === 'Overdue' ? 'bad' : 'default', onClick: () => setPickerFilter(key),
            }))}
        </div>
        {(loading || !factories) && <p role="status" className="text-sm text-ink-soft">Loading factories…</p>}
        <ul className="space-y-2">{visibleFactories.map(({ factory, rank, summary }) => <li key={factory.id}>
          <button disabled={loading} type="button" data-visit-factory={factory.id} aria-label={factory.name}
            aria-describedby={`${id}-due-${factory.id}${summary ? ` ${id}-resume-${factory.id}` : ''} ${id}-factory-${factory.id}`} className={`pressable block min-h-11 w-full space-y-1 rounded-xl border border-s-4 p-3 text-start tactile-1 focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50 ${summary ? 'border-gold/40 bg-gold-wash/40 border-s-gold-deep' : `border-line bg-surface ${dueAccent(rank, !!factory.nextDue)}`}`}
            onClick={event => { factoryOpener.current = event.currentTarget; return open(factory.id); }}>
            <span className="flex items-start justify-between gap-2">
              <span dir="auto" className="min-w-0 break-words text-base font-bold leading-snug text-ink">{factory.name}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                {summary && <span id={`${id}-resume-${factory.id}`} className={`${pill} bg-gold-wash font-semibold text-gold-ink`}>Resume draft</span>}
                {renderVisitDuePill({ row: factory, today, id: `${id}-due-${factory.id}` })}
              </span>
            </span>
            <span id={`${id}-factory-${factory.id}`} className="block space-y-0.5">
              {(factory.brand || factory.plant) && <span dir="auto" className="block break-words text-xs font-normal text-ink-soft">{[factory.brand, factory.plant].filter(Boolean).join(' · ')}</span>}
              <span className="block text-xs font-normal text-ink-soft">{factory.ingredientCount} ingredients · {factory.productCount} products</span>
              {summary && <span className="block text-xs font-medium text-gold-ink">{summary.checked + summary.not_used + summary.alert} marked · {summary.alert} {summary.alert === 1 ? 'alert' : 'alerts'} · Saved on this phone</span>}
            </span>
          </button>
        </li>)}</ul>
        {factories && !visibleFactories.length && <p role="status" className="text-ink-soft">No matching factories.</p>}
      </section>}
    {sheet && draft && <ItemSheet initial={sheet.initial} alert={!!sheet.kind} onClose={() => editSheet(null)} onChange={row => editSheet({ ...sheet, initial: row })} onSave={row => {
      const next = sheet.kind && sheet.itemId ? setMark(draft, sheet.kind, sheet.itemId, { status: 'alert', note: row.note, photo: row.photo }) : { ...draft, offList: sheet.index === undefined ? [...draft.offList, row] : draft.offList.map((value, index) => index === sheet.index ? row : value) };
      try { buildPayload(next, ANSWER_PHOTO_MAX_CHARS); } catch (error) { return error instanceof Error ? error.message : 'The report exceeds its limit.'; }
      if (update({ ...next, editor: undefined })) { setSheet(null); return; }
      return 'The item could not be saved. Check the report limits (up to 4 photos) and phone storage.';
    }} />}
  </div></div>;
}
