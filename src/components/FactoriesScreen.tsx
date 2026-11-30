import { itemListEditor, type CompanyItemList } from './CompanyItemLists';
import { PlaceKindFlip } from './PlaceKindFlip';
import { CompanyScreen } from './CompanyScreen';
import { CompanyRemovalSheet, companyRemovalRequest } from './CompanyInfoSheet';
import { FeesAccountantSettings } from './FeesAccountantSettings';
import { PayScreen } from './PayScreen';
import { yearlyVisits } from '../lib/fees';
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FactoryItemsCatalog, renderFilterPill, renderSearchField, renderSegmentedTabs, dueAccent, dueRank, matchesFields, pill, type CatalogItem } from './FactoryItemsCatalog';
import { InspectionReportDetail, InspectionReportsInbox } from './InspectionReportsInbox';
import { VisitScheduleEditor } from './VisitScheduleEditor';
import { useVisitFocus, renderVisitDuePill, VisitSheet, visitRequest, visitTime } from './FactoryVisitScreen';
import { calendarDate, displayDate, type ScheduleData, type ScheduleCompany } from '../lib/visitSchedule';
import { ChevronRight, Plus, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { sourceRequest, sourceStatus, type SourceConnection } from '../lib/sources';
import { sourceButton } from './SourceConnectSheet';
import { SourcesSheet } from './SourcesSheet';
import { SheetRecordEditor, SheetRecordList, sheetSectionNames } from './SheetRecordEditor';
import { airtableMappingCopy, type SourceSection } from '../lib/sourcePreview';
import { SourceCompanyEditor } from './SourceCompanyEditor';
import { canEdit, lastReadText, providers } from '../lib/sourcesSetup';
import type { ReportSummary } from '../lib/inspectionVisit';
interface Factory { archived?: boolean; removalPending?: boolean; companyFee?: number; address?: string; type?: string; id: string; name: string; brand?: string; plant?: string; ingredientCount: number; productCount: number }
interface Props { isOpen: boolean; onClose: () => void; timeZone: string; role?: string }
export function FactoriesScreen({ isOpen: requestedOpen, onClose: requestedClose, timeZone, role = 'admin' }: Props) {
  const [oauthReturn, setOauthReturn] = useState(() => typeof window !== 'undefined' && role === 'admin' && ['google_sheets', 'excel'].includes(new URLSearchParams(window.location.search).get('sources') || ''));
  const isOpen = requestedOpen || oauthReturn;
  const onClose = () => { setOauthReturn(false); if (oauthReturn) { const url = new URL(window.location.href); url.searchParams.delete('sources'); url.searchParams.delete('signin'); window.history.replaceState(null, '', url); } requestedClose(); };
  const root = useVisitFocus(onClose, isOpen);
  const [sheetList, setSheetList] = useState<SourceSection | null>(null);
  const [sheetRecord, setSheetRecord] = useState<{ section: SourceSection; row?: Pick<Factory, 'id' | 'name'> } | null>(null);
  const [companyEditor, setCompanyEditor] = useState(false);
  const [companyScreen, setCompanyScreen] = useState<Factory | null>(null);
  const [feesSettings, setFeesSettings] = useState(false), [payOpen, setPayOpen] = useState(false);
  const [scheduleData, setScheduleData] = useState<ScheduleData | null>(null);
  const [scheduleFailed, setScheduleFailed] = useState(false);
  const [scheduleReload, setScheduleReload] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setScheduleFailed(false);
    if (!isOpen) { setScheduleData(null); setEditing(null); return; }
    void visitRequest('/api/inspections/schedule').then(data => { if (active && data.settings && data.people) setScheduleData(data); }).catch(() => { if (active) { if (role === 'coordinator') setScheduleFailed(true); else setError("Couldn't load visit schedules. Try again."); } });
    return () => { active = false; };
  }, [isOpen, scheduleReload]);
  const updateCompany = (company: ScheduleCompany) => setScheduleData(data => data && ({ ...data, companies: data.companies.map(row => row.id === company.id ? company : row) }));
  const [connection, setConnection] = useState<SourceConnection | null>(null);
  const [visitGroup1Label, setVisitGroup1Label] = useState('Group 1');
  const [companies, setCompanies] = useState<Factory[]>([]);
  const sheetSections = role === 'admin' && connection?.sourceType === 'google_sheets' ? connection.sheetsEditSections : undefined;
  const [selectedCompany, setSelectedCompany] = useState<Factory | null>(null);
  const [initialItemList, setInitialItemList] = useState<CompanyItemList>();
  const [itemsRevision, setItemsRevision] = useState(0);
  const [reportsOpen, setReportsOpen] = useState<{ companyId?: string; companyName?: string } | null>(null);
  const [reportDetail, setReportDetail] = useState<string | null>(null);
  const [recentReports, setRecentReports] = useState<ReportSummary[] | null>(null);
  const [reportError, setReportError] = useState(false);
  const [reportsReload, setReportsReload] = useState(0);
  const id = useId();
  const [tab, setTab] = useState<'companies' | 'reports' | 'settings'>(oauthReturn ? 'settings' : 'companies');
  const [filter, setFilter] = useState<'All' | 'Overdue' | 'Due soon' | 'Archived'>('All');
  const [query, setQuery] = useState('');
  const [more, setMore] = useState<string | null>(null);
  const moreButton = useRef<HTMLButtonElement | null>(null);
  const archived = role === 'admin' && filter === 'Archived';
  const [removal, setRemoval] = useState<Factory | null>(null);
  const [companyChange, setCompanyChange] = useState('');
  const [restoring, setRestoring] = useState<string | null>(null);
  const [addHelp, setAddHelp] = useState(false);
  const restoreLock = useRef(false);
  const companiesHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setRecentReports(null); setReportError(false);
    void (async () => {
      const reports: ReportSummary[] = [];
      const query = new URLSearchParams({ limit: '3', more: '1' });
      do {
        const page = await visitRequest(`/api/inspections/reports?${query}`);
        if (!active) return;
        reports.push(...page.reports);
        if (!page.nextCursor || reports.length >= 3) break;
        query.set('before', JSON.stringify(page.nextCursor));
      } while (active);
      if (active) setRecentReports(reports.slice(0, 3));
    })().catch(() => { if (active) setReportError(true); });
    return () => { active = false; };
  }, [isOpen, reportsReload, role]);
  const [settings, setSettings] = useState(oauthReturn);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const refreshingRef = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    const request = ++generation.current;
    if (!isOpen) { setSettings(false); setReportsOpen(null); setReportDetail(null); setRemoval(null); setFilter('All'); setTab('companies'); setQuery(''); setMore(null); setCompanyChange(''); setAddHelp(false); setCompanyEditor(false); setCompanyScreen(null); setFeesSettings(false); setPayOpen(false); setSelectedCompany(null); setInitialItemList(undefined); setSheetList(null); setSheetRecord(null); return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    const schedule = (current: SourceConnection) => {
      if ((current.status !== 'recovering' && (current.status !== 'never' || polls >= 10)) || generation.current !== request) return;
      timer = setTimeout(async () => {
        if (generation.current !== request) return;
        polls += 1;
        let next = current;
        try {
          if (current.status === 'recovering') {
            const saved = await sourceRequest('/api/sources/connection');
            if (generation.current !== request) return;
            if (saved.status === 'recovering') schedule(saved);
            else setReload(k => k + 1);
            return;
          }
          const result = await sourceRequest('/api/factories');
          if (generation.current !== request) return;
          next = { ...current, ...result.status };
          setConnection(next); setCompanies(next.status === 'never' ? [] : result.companies || []); setError('');
        } catch (e) {
          if (generation.current !== request) return;
          setError(e instanceof Error ? e.message : "Couldn't load factories. Try again.");
        }
        schedule(next);
      }, polls >= 10 ? 30000 : 3000);
    };
    setCompanies([]); setError('');
    void (async () => {
      try {
        if (role !== 'admin') {
          const result = await visitRequest('/api/visits/factories');
          if (generation.current === request) { setCompanies(result.companies || []); setVisitGroup1Label(result.group1Label ?? 'Group 1'); }
          return;
        }
        const response = await apiFetch('/api/sources/connection');
        const next = response.status === 404 ? { sourceType: null } : await response.json();
        if (response.status !== 404 && (!response.ok || next.error && !next.sourceType)) throw new Error(next.error || "Couldn't load the connection. Try again.");
        let list: Factory[] = [];
        let status = {};
        if (next.sourceType && next.status !== 'recovering') {
          const result = await sourceRequest('/api/factories');
          list = result.companies || [];
          status = result.status || {};
        }
        if (generation.current !== request) return;
        const current = { ...next, ...status };
        setConnection(current); setCompanies(current.status === 'never' ? [] : list);
        schedule(current);
      } catch (e) { if (generation.current === request) setError(e instanceof Error ? e.message : "Couldn't load factories. Try again."); }
    })();
    return () => { generation.current += 1; clearTimeout(timer); };
  }, [isOpen, reload, role]);
  const refresh = async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true; setRefreshing(true); setError('');
    const request = generation.current;
    try {
      await sourceRequest('/api/sources/refresh', 'POST');
      if (generation.current === request) setReload(k => k + 1);
    } catch (e) { if (generation.current === request) setError(e instanceof Error ? e.message : "Couldn't refresh. Try again."); }
    finally { refreshingRef.current = false; setRefreshing(false); }
  };
  const addCompany = () => {
    if (sheetSections?.includes('companies')) setSheetRecord({ section: 'companies' });
    else if (canEdit(role, connection)) setCompanyEditor(true);
    else setAddHelp(true);
  };
  const showArchived = () => {
    setFilter('Archived');
    companiesHeading.current?.focus();
  };
  const companyChanged = (change: string) => {
    setCompanyScreen(null); setRemoval(null); setCompanyChange(change);
    setReload(k => k + 1); setScheduleReload(k => k + 1);
  };
  const restore = async (company: Factory) => {
    if (!connection?.companySource || restoreLock.current) return;
    restoreLock.current = true; setRestoring(company.id); setError('');
    try {
      await companyRemovalRequest(company.id, connection.companySource, 'restore');
      companyChanged('Company restored');
    } catch (error) { setError((error as Error).message); }
    finally { restoreLock.current = false; setRestoring(null); }
  };
  const scheduleById = useMemo(() => new Map((scheduleData?.companies ?? []).map(c => [c.id, c])), [scheduleData]);
  const reportStats = useMemo(() => {
    const stats = new Map<string, { count: number; followUp: boolean }>();
    let followUps = 0;
    for (const report of recentReports ?? []) {
      const previous = stats.get(report.companyId);
      const followUp = !!report.followUp || report.status === 'follow_up';
      if (followUp) followUps++;
      stats.set(report.companyId, { count: (previous?.count ?? 0) + 1, followUp: followUp || !!previous?.followUp });
    }
    return { stats, followUps };
  }, [recentReports]);
  const companyGroups = useMemo(() => {
    const active = companies.filter(company => !company.archived).map(company => ({
      company, rank: dueRank(scheduleById.get(company.id), scheduleData?.today),
      overdue: scheduleById.get(company.id)?.overdueDays ?? 0,
    })).sort((a, b) => a.rank - b.rank || (a.rank === 0 ? b.overdue - a.overdue : 0) || a.company.name.localeCompare(b.company.name));
    return {
      All: active.map(row => row.company),
      Overdue: active.filter(row => row.rank === 0).map(row => row.company),
      'Due soon': active.filter(row => row.rank === 1).map(row => row.company),
      Archived: companies.filter(company => company.archived).sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [companies, scheduleById, scheduleData?.today]);
  const visible = useMemo(() => companyGroups[filter === 'Archived' && !archived ? 'All' : filter]
    .filter(company => matchesFields(query.trim().toLocaleLowerCase(), [company.name, company.brand, company.plant, company.address])),
  [companyGroups, filter, archived, query]);
  const scheduleSections = sheetSections?.filter(section => section !== 'companies') ?? [];
  const selectedTab = tab === 'settings' && role !== 'admin' ? 'companies' : tab;
  const tabs = [
    { key: 'companies' as const, label: <span className="inline-flex items-center justify-center gap-1">Companies <span className="rounded-full bg-sunken px-1.5 py-0.5 text-xs font-medium text-ink-soft tabular-nums">{companyGroups.All.length}</span></span> },
    { key: 'reports' as const, label: <span className="inline-flex items-center justify-center gap-1">Reports {recentReports && <span aria-label={reportStats.followUps ? 'Recent reports needing follow-up' : 'Recent reports'}
      className={`${pill} tabular-nums ${reportStats.followUps ? 'bg-bad-bg text-bad' : 'bg-sunken text-ink-soft'}`}>{reportStats.followUps || recentReports.length}</span>}</span> },
    ...(role === 'admin' ? [{ key: 'settings' as const, label: 'Settings' }] : []),
  ];
  const editingCompany = editing ? scheduleById.get(editing) : undefined;
  function panelProps(key: typeof tab) {
    return { role: 'tabpanel', id: `${id}-${key}`, 'aria-labelledby': `${id}-${key}-tab` };
  }
  if (!isOpen) return null;
  return <div ref={root} role="dialog" aria-modal="true" aria-label="Factories" className="fixed inset-0 z-50 overflow-y-auto bg-paper text-ink" data-factories>
    <div className="mx-auto max-w-2xl space-y-3.5 px-4 pt-3 pb-24">
      <header className="flex items-center gap-2.5">
        <button type="button" aria-label="Close" onClick={onClose} className={`${sourceButton} flex h-11 w-11 shrink-0 items-center justify-center rounded-xl px-0`}><X aria-hidden="true" className="h-5 w-5" /></button>
        <h2 className="min-w-0 flex-1 truncate text-xl font-bold">Factories</h2>
        {role === 'admin' && <button type="button" onClick={addCompany} className="pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-gold-deep px-3.5 py-2 text-sm font-semibold text-paper focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"><Plus aria-hidden="true" className="h-4 w-4" />Add company</button>}
      </header>
      {renderSegmentedTabs({ id, label: 'Factories sections', selected: selectedTab, onSelect: setTab, tabs })}
      {tabs.filter(({ key }) => key !== selectedTab).map(({ key }) => <div key={key} {...panelProps(key)} hidden />)}
      {error && <p role="alert" className="break-words text-base text-bad">{error}</p>}
      {selectedTab === 'reports' && <section {...panelProps('reports')} className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="recent-visit-reports" className="text-xl font-semibold">Recent visit reports</h3>
          <button type="button" className={sourceButton} onClick={() => setReportsOpen({})}>View all reports</button>
        </div>
        {reportError ? <div className="space-y-2 rounded-xl border border-line bg-surface p-4">
          <p role="alert" className="text-bad">Couldn't load visit reports.</p>
          <button type="button" className={sourceButton} onClick={() => setReportsReload(k => k + 1)}>Try again</button>
        </div> : !recentReports ? <div role="status" className="space-y-2">
          <span className="sr-only">Loading reports…</span>
          {[0, 1, 2].map(i => <div key={i} aria-hidden="true" className="h-16 rounded-xl border border-line bg-sunken" />)}
        </div> : recentReports.length ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface tactile-1">
          {recentReports.map(report => <li key={report.id}>
            <button type="button" className="pressable block min-h-11 w-full rounded-xl p-4 text-left focus-visible:ring-2 focus-visible:ring-gold" onClick={() => setReportDetail(report.id)}>
              <span dir="auto" className="block truncate font-semibold">{report.companyName}</span>
              <span className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft"><time dateTime={report.startedAt}>{visitTime(report.startedAt, timeZone)}</time><span dir="auto" className="min-w-0 truncate">{report.mashgiachName}</span>{(report.followUp || report.status === 'follow_up') && <span className="rounded-full bg-warn-bg px-2 py-1 text-xs font-semibold text-warn">Needs follow-up</span>}</span>
            </button>
          </li>)}
        </ul> : <p className="text-ink-soft">No visit reports yet</p>}
      </section>}
      {selectedTab === 'companies' && <section {...panelProps('companies')} className="space-y-2.5">
        <h3 ref={companiesHeading} tabIndex={-1} id="factory-companies" className="sr-only">Companies</h3>
        {role === 'coordinator' && <p className="text-sm text-ink-soft">Showing the companies assigned to you.</p>}
        {renderSearchField({ 'aria-label': 'Search companies', placeholder: 'Search companies, brands, plants…', value: query, onChange: event => setQuery(event.target.value) })}
        <div className="-my-1 flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Company filters">
          {(['All', 'Overdue', 'Due soon', 'Archived'] as const).filter(key => key !== 'Archived' || role === 'admin').map(key =>
            renderFilterPill({
              key, label: `${key} (${companyGroups[key].length})`, active: filter === key,
              tone: key === 'Overdue' ? 'bad' : 'default',
              onClick: () => { setFilter(key); setMore(null); },
            }))}
        </div>
        {companyChange && <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl bg-ok-bg p-4 text-ok">
          <p>{companyChange}</p>
          {companyChange === 'Company archived' && <button type="button" className={sourceButton} onClick={showArchived}>View archived companies</button>}
        </div>}
        {scheduleFailed && <p role="alert"><button type="button" className={sourceButton} onClick={() => setScheduleReload(k => k + 1)}>Couldn't load visit schedules. Try again</button></p>}
        {role === 'admin' && connection && !connection.sourceType ? <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          <p>Connect your database to see your factories here.</p><button type="button" onClick={() => setSettings(true)} className={sourceButton}>Connect</button>
        </div> : <ul className="space-y-2">{visible.map(company => {
          const row = scheduleById.get(company.id);
          const rank = dueRank(row, scheduleData?.today);
          const last = company.archived ? scheduleData?.archivedLastVisits?.[company.id] : row?.lastVisit;
          const report = reportStats.stats.get(company.id);
          const canFlip = role === 'admin' && !company.archived && !company.removalPending;
          const canSchedule = !company.archived && (role === 'coordinator' || !!row);
          return <li key={company.id} className={`min-w-0 space-y-1.5 rounded-xl border border-s-4 border-line bg-surface p-3 tactile-1 ${dueAccent(rank, !!row?.nextDue, report?.followUp)}`}>
            <div className="flex items-start justify-between gap-2">
              <h3 dir="auto" className="min-w-0 break-words text-base font-bold leading-snug">{company.name}</h3>
              {!company.archived && !company.removalPending && <span className="shrink-0">{renderVisitDuePill({ row, today: scheduleData?.today, unavailable: role === 'coordinator' && !row })}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 text-xs leading-snug text-ink-soft">
              {(company.brand || company.plant) && <p dir="auto" className={`break-words ${!company.removalPending ? "after:ms-1.5 after:content-['·']" : ''}`}>{[company.brand, company.plant].filter(Boolean).join(' · ')}</p>}
              {!company.removalPending && <p>{company.ingredientCount} ingredients · {company.productCount} products</p>}
            </div>
            {!company.removalPending && <>
              <p className="text-xs leading-snug text-ink-soft">Last visit {last && scheduleData ? <>
                {displayDate(calendarDate(last.at, scheduleData.timeZone), scheduleData.today)} · <bdi>{last.mashgiachName}</bdi>
              </> : role === 'coordinator' && !row ? <span aria-label="Not loaded yet">—</span> : 'None yet'}
              {report?.followUp && <span className="font-semibold text-warn"> · Needs follow-up</span>}</p>
              {row?.mute && scheduleData && (row.mute.until === null || row.mute.until >= scheduleData.today) && <p className="text-xs text-ink-soft">Alerts off</p>}
            </>}
            <div className="-mb-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0 border-t border-line pt-0.5">
              {!company.removalPending && <button type="button" className="pressable inline-flex min-h-11 shrink-0 items-center whitespace-nowrap py-1.5 focus-visible:ring-2 focus-visible:ring-gold" onClick={() => setSelectedCompany(company)}><span className="rounded-lg bg-sunken px-2 py-1.5 text-xs font-semibold text-ink">Ingredients &amp; Products</span></button>}
              <button type="button" className="pressable inline-flex min-h-11 shrink-0 items-center whitespace-nowrap py-1.5 focus-visible:ring-2 focus-visible:ring-gold" title={report ? `${report.count} recent ${report.count === 1 ? 'report' : 'reports'}` : undefined} onClick={() => setReportsOpen({ companyId: company.id, companyName: company.name })}><span className="rounded-lg bg-sunken px-2 py-1.5 text-xs font-semibold text-ink">Reports{report ? ` (${report.count})` : ''}</span></button>
              {!company.removalPending && <button type="button" className="pressable ms-auto inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-1.5 text-xs font-semibold text-ink-soft hover:text-ink focus-visible:ring-2 focus-visible:ring-gold" onClick={() => setCompanyScreen(company)}>Details ›</button>}
              {(canFlip || canSchedule) && <button type="button" aria-label={`More actions for ${company.name}`} aria-expanded={more === company.id}
                aria-controls={`${id}-actions-${company.id}`} className="pressable -me-1.5 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg focus-visible:ring-2 focus-visible:ring-gold"
                data-escape-disclosure={more === company.id}
                onKeyDown={event => { if (event.key === 'Escape' && more === company.id) { event.stopPropagation(); setMore(null); } }}
                onClick={event => { moreButton.current = event.currentTarget; setMore(more === company.id ? null : company.id); }}><span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-xs font-semibold text-ink-soft">⋯</span></button>}
              {company.removalPending ? <button type="button" className={sourceButton} onClick={() => setRemoval(company)}>Continue permanent removal</button> :
                company.archived && <button type="button" className={sourceButton} disabled={restoring !== null} onClick={() => void restore(company)}>{restoring === company.id ? 'Saving…' : 'Restore company'}</button>}
            </div>
            {more === company.id && <div data-escape-disclosure="true" id={`${id}-actions-${company.id}`} className="flex flex-wrap gap-2 rounded-lg bg-sunken p-2"
              onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setMore(null); moreButton.current?.focus(); } }}>
              {canSchedule && <button type="button" className={sourceButton} disabled={!row} onClick={() => setEditing(company.id)}>Set visit schedule</button>}
              {canFlip && <PlaceKindFlip companyId={company.id} currentKind="factory"
                onChanged={() => { setMore(null); setCompanies(rows => rows.filter(row => row.id !== company.id)); setReload(n => n + 1); setScheduleReload(n => n + 1); }} onError={setError} />}
            </div>}
          </li>;
        })}</ul>}
        {!visible.length && (archived || query || filter !== 'All') && <p role="status" className="text-ink-soft">
          {archived && !companyGroups.Archived.length ? 'No archived companies.' : 'No matching companies.'}
        </p>}
      </section>}
      {selectedTab === 'settings' && <section {...panelProps('settings')} className="space-y-4">
        <section className="space-y-2 rounded-xl border border-line bg-surface p-4 tactile-1">
          <h4 className="font-semibold">Visit scheduling</h4>
          <p className="text-ink-soft">Choose how Shutfey calculates the next visit and whether mashgichim can visit companies they aren't assigned to.</p>
          {scheduleData ? <VisitScheduleSettings data={scheduleData} onSaved={settings => setScheduleData(data => data && ({ ...data, settings }))} /> :
            <button type="button" disabled className={sourceButton}>Visit schedule settings</button>}
        </section>
        <section className="space-y-2 rounded-xl border border-line bg-surface p-4 tactile-1">
          <h4 className="font-semibold">Fees and payments</h4>
          <button type="button" className={sourceButton} onClick={() => setPayOpen(true)}>Pay</button>
          <p className="text-ink-soft">Review amounts and payments</p>
          <button type="button" className={sourceButton} onClick={() => setFeesSettings(true)}>Fees and accountant</button>
          <p className="text-ink-soft">Manage fee rules and accountant settings.</p>
        </section>
        <section className="space-y-2 rounded-xl border border-line bg-surface p-4 tactile-1">
          <h4 className="font-semibold">Connected data</h4>
          <p role="status" className="break-words text-ink-soft">{connection ? sourceStatus(connection, timeZone) : 'Loading factories…'}</p>
          <p className="text-ink-soft">{lastReadText(connection?.refreshedAt, timeZone)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={sourceButton} disabled={!connection} onClick={() => setSettings(true)}>Source settings</button>
            <button type="button" className={sourceButton} disabled={refreshing || !connection?.sourceType || connection.status === 'recovering'} onClick={() => void refresh()}>{refreshing ? 'Refreshing…' : 'Refresh company data'}</button>
          </div>
        </section>
        {!!sheetSections?.length && <section className="space-y-2 rounded-xl border border-line bg-surface p-4">
          <h4 className="font-semibold">Manage source records</h4>
          <div className="flex flex-wrap gap-2">
            {sheetSections.includes('companies') && <button type="button" className={sourceButton} onClick={() => setSheetList('companies')}>Companies</button>}
            {scheduleSections.map(section => <button key={section} type="button" className={sourceButton} onClick={() => setSheetList(section)}>{sheetSectionNames[section]}</button>)}
          </div>
        </section>}
      </section>}
    </div>
    {addHelp && <VisitSheet title="Add company" onClose={() => setAddHelp(false)}>
      <p>{connection?.sourceType === 'google_sheets'
        ? 'Enable editing for Companies in Source settings to add companies from Shutfey.'
        : 'Connect a source that supports adding companies and enable write access in Source settings.'}</p>
      <button type="button" className={sourceButton} disabled={!connection} onClick={() => { setAddHelp(false); setSettings(true); }}>Open source settings</button>
    </VisitSheet>}
    {selectedCompany && <CompanyItemsSheet key={selectedCompany.id} isAdmin={role === 'admin'} company={selectedCompany}
      group1Label={role === 'admin' ? connection?.group1Label || 'Group 1' : visitGroup1Label} revision={itemsRevision}
      manageTargets={selectedCompany.archived ? undefined : {
        ingredients: itemListEditor(role, connection, 'ingredients'), products: itemListEditor(role, connection, 'products'),
      }}
      onManage={(list, target) => {
        if (target === 'sheet') setSheetList(list);
        else { setInitialItemList(list); setCompanyScreen(selectedCompany); }
      }} onClose={() => setSelectedCompany(null)} />}
    {companyScreen && <CompanyScreen key={`${role}:${companyScreen.id}`} company={companyScreen} timeZone={timeZone} role={role} connection={connection}
      yearlyCount={yearlyVisits(scheduleById.get(companyScreen.id)?.schedule, scheduleData?.today.slice(0, 4) || '')}
      initialItemList={initialItemList}
      onClose={() => {
        setCompanyScreen(null);
        setInitialItemList(undefined);
        if (initialItemList) setItemsRevision(k => k + 1);
      }}
      onSourceSaved={() => { setReload(k => k + 1); setScheduleReload(k => k + 1); }}
      onRemove={!initialItemList && role === 'admin' && connection?.companySource ? (name) => setRemoval({ ...companyScreen, name }) : undefined} />}
    {removal && connection?.companySource && <CompanyRemovalSheet company={removal} source={connection.companySource}
      sourceName={providers.find(p => p.id === connection.sourceType)?.name ?? 'Connected source'}
      onClose={() => setRemoval(null)} onChanged={companyChanged} onPending={() => { setCompanyScreen(null); setReload(k => k + 1); setScheduleReload(k => k + 1); }} />}
    {role === 'admin' && feesSettings && <FeesAccountantSettings role={role} onClose={() => setFeesSettings(false)} />}
    {role === 'admin' && payOpen && <PayScreen role={role} timeZone={timeZone} onClose={() => setPayOpen(false)} />}
    {editingCompany && scheduleData && <VisitScheduleEditor key={editing} company={editingCompany} data={scheduleData} isAdmin={role === 'admin'} onSaved={updateCompany} onClose={() => setEditing(null)} />}
    {reportsOpen && <InspectionReportsInbox timeZone={timeZone}
      initialFilters={reportsOpen.companyId ? { companyId: reportsOpen.companyId } : undefined}
      initialCompanyName={reportsOpen.companyName} onClose={() => { setReportsOpen(null); setReportsReload(k => k + 1); }} />}
    {reportDetail && <InspectionReportDetail key={reportDetail} id={reportDetail} timeZone={timeZone} onClose={() => setReportDetail(null)}
      onUpdated={report => setRecentReports(rows => rows?.map(row => row.id === report.id ? report : row) ?? null)} />}
    {canEdit(role, connection) && companyEditor && <SourceCompanyEditor company={{ name: '' }} source={providers.find(p => p.id === connection?.sourceType)?.name || ''} onClose={() => setCompanyEditor(false)} onSaved={() => { setReload(k => k + 1); setScheduleReload(k => k + 1); }} />}
    {sheetList && sheetSections?.includes(sheetList) && !sheetRecord &&
      <SheetRecordList section={sheetList} onClose={() => {
        setSheetList(null);
        if (selectedCompany) setItemsRevision(k => k + 1);
      }}
        onChoose={row => setSheetRecord({ section: sheetList, row })}
        onAdd={() => setSheetRecord({ section: sheetList })} />}
    {sheetRecord && sheetSections?.includes(sheetRecord.section) &&
      <SheetRecordEditor key={sheetRecord.row?.id ?? sheetRecord.section} {...sheetRecord} onClose={() => setSheetRecord(null)}
        onSaved={() => { setReload(k => k + 1); setScheduleReload(k => k + 1); }} />}
    {role === 'admin' && connection && <React.Fragment key={connection.status === 'recovering' ? 'recovery' : 'setup'}><SourcesSheet timeZone={timeZone} isOpen={settings} connection={connection} onClose={() => setSettings(false)} onSaved={() => setReload(k => k + 1)} /></React.Fragment>}
  </div>;
}

interface FactoryItem extends CatalogItem {
  certificationRaw?: string; confidence?: number; agency: string;
  group1: boolean; group1Source: 'source' | 'admin';
}
const itemTabs = { ingredients: 'Ingredients', products: 'Products' } as const;
type ItemEditorTarget = NonNullable<ReturnType<typeof itemListEditor>>;
export function CompanyItemsSheet({ company, group1Label, onClose, isAdmin = true, revision = 0, manageTargets, onManage }: {
  key?: string; isAdmin?: boolean; company: Pick<Factory, 'id' | 'name'> & Partial<Pick<Factory, 'ingredientCount' | 'productCount'>>;
  group1Label: string; revision?: number; manageTargets?: Partial<Record<CompanyItemList, ItemEditorTarget | undefined>>;
  onClose(): void; onManage?(list: CompanyItemList, target: ItemEditorTarget): void;
}) {
  const [items, setItems] = useState<(Record<CompanyItemList, FactoryItem[]> & { connectedLists?: Record<CompanyItemList, boolean> }) | null>(null);
  const [list, setList] = useState<CompanyItemList>('ingredients');
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const lock = useRef(false);
  const root = useVisitFocus(onClose);
  const id = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef({ ingredients: 0, products: 0 });
  const tabButtons = useRef<Partial<Record<CompanyItemList, HTMLButtonElement | null>>>({});
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scrollPositions.current[list];
  }, [list]);
  const selectList = (next: CompanyItemList) => {
    if (scroll.current) scrollPositions.current[list] = scroll.current.scrollTop;
    setError('');
    setList(next);
  };
  const tabKey = (event: React.KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const next = event.key === 'Home' ? 'ingredients' : event.key === 'End' ? 'products'
      : list === 'ingredients' ? 'products' : 'ingredients';
    event.preventDefault();
    selectList(next);
    tabButtons.current[next]?.focus();
  };
  useEffect(() => {
    let active = true;
    setLoadFailed(false);
    setError('');
    const request = isAdmin ? sourceRequest(`/api/factories/${encodeURIComponent(company.id)}/items`) : visitRequest(`/api/visits/factories/${encodeURIComponent(company.id)}`);
    void request.then(result => { if (active) setItems(result); }).catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [company.id, isAdmin, revision, retry]);
  const mark = async (kind: 'ingredient' | 'product', item: FactoryItem, group1: boolean | null) => {
    if (!isAdmin || lock.current) return;
    lock.current = true; setSaving(`${kind}:${item.id}`); setError('');
    try {
      const result = await sourceRequest('/api/sources/group1', 'PUT', { kind, itemId: item.id, group1 });
      const key = kind === 'ingredient' ? 'ingredients' : 'products';
      setItems(current => current && { ...current, [key]: current[key].map(row => row.id === item.id ? result.item : row) });
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't save. Try again."); }
    finally { lock.current = false; setSaving(null); }
  };
  const catalogItems = useMemo(() => items?.[list].map(item => ({ ...item, certifyingAgency: item.certifyingAgency || item.agency })), [items, list]);
  const counts = { ingredients: items?.ingredients.length ?? company.ingredientCount, products: items?.products.length ?? company.productCount };
  const target = isAdmin ? manageTargets?.[list] : undefined;
  const title = `${company.name} — items`;
  const kind = list === 'ingredients' ? 'ingredient' : 'product';
  const panel = loadFailed ? <div className="space-y-2">
    <p role="alert" className="text-base text-bad">Couldn't load the item lists. Try again.</p>
    <button type="button" className={sourceButton} onClick={() => {
      tabButtons.current[list]?.focus();
      setItems(null);
      setRetry(k => k + 1);
    }}>Try again</button>
  </div> : !items ? <div role="status" className="space-y-2">
    <p className="text-base text-ink-soft">Loading ingredients and products…</p>
    <div aria-hidden="true" className="h-16 rounded-lg border border-line bg-sunken" />
  </div> : items.connectedLists?.[list] === false ? <p className="text-base text-ink-soft">{airtableMappingCopy.missing(itemTabs[list])}</p> : <>
    {isAdmin && (target && onManage ? <button type="button" disabled={saving !== null} onClick={() => onManage(list, target)}
      className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg bg-gold-deep px-4 py-2 text-left text-base font-semibold text-paper hover:enabled:brightness-95 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 active:enabled:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 transition-transform duration-(--dur-fast) ease-shutfey">
      Manage {list}<ChevronRight aria-hidden="true" className="size-5 shrink-0" />
    </button> : <p className="text-sm text-ink-soft">Editing is unavailable for this source.</p>)}
    <FactoryItemsCatalog<FactoryItem> key={list} items={catalogItems ?? []}
      label={list}
      details={item => {
        const extraCert = item.certificationRaw && item.certificationRaw.trim() !== item.certifyingAgency?.trim();
        const lowConf = item.confidence !== undefined && item.confidence < 0.8;
        const showGroup1 = !!item.group1 || item.group1Source === 'admin';
        if (!extraCert && !lowConf && !showGroup1) return null;
        return <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
          {extraCert && <span dir="auto" className="break-words">{item.certificationRaw}</span>}
          {lowConf && <span className={`${pill} bg-warn-bg text-warn`}>Check</span>}
          {showGroup1 && <span className={`${pill} bg-sunken text-ink-soft`}>{group1Label}: {item.group1 ? 'Yes' : '—'}{item.group1Source === 'admin' ? ' (set by admin)' : ''}</span>}
        </div>;
      }}
      actions={isAdmin ? item => <>
        <button type="button" className={sourceButton} disabled={saving !== null} onClick={() => void mark(kind, item, !item.group1)}>
          {saving === `${kind}:${item.id}` ? 'Saving…' : item.group1 ? `Remove ${group1Label}` : `Mark as ${group1Label}`}
        </button>
        {item.group1Source === 'admin' && <button type="button" className={sourceButton} disabled={saving !== null}
          onClick={() => void mark(kind, item, null)}>Use source value</button>}
      </> : undefined} />

  </>;

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim">
    <div ref={root} role="dialog" aria-modal="true" aria-label={title}
      className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-2xl bg-surface text-ink tactile-4">
      <header className="shrink-0 space-y-2.5 border-b border-line px-4 pt-3.5 pb-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 dir="auto" className="break-words text-xl font-bold leading-snug">{title}</h2>
            <p id={`${id}-lists`} className="text-xs text-ink-soft">Factory item lists</p>
          </div>
          <button type="button" aria-label="Close" className={`${sourceButton} flex h-11 w-11 shrink-0 items-center justify-center rounded-xl px-0`} onClick={onClose}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div role="tablist" aria-labelledby={`${id}-lists`} className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-sunken p-1">
          {(['ingredients', 'products'] as const).map(key => <button key={key} type="button" role="tab"
            ref={button => { tabButtons.current[key] = button; }} id={`${id}-${key}-tab`} aria-controls={`${id}-${key}`}
            aria-selected={list === key} tabIndex={list === key ? 0 : -1} onClick={() => selectList(key)} onKeyDown={tabKey}
            className="flex min-h-11 min-w-0 items-center justify-center gap-x-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-soft transition-colors focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-gold active:scale-[0.97] aria-selected:bg-surface aria-selected:text-ink aria-selected:tactile-1">
            {itemTabs[key]}{items?.connectedLists?.[key] !== false && counts[key] !== undefined && <span className="text-xs font-medium text-ink-soft tnum">{`(${counts[key]})`}</span>}
          </button>)}
        </div>
      </header>
      <div ref={scroll} className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4">
        {(['ingredients', 'products'] as const).map(key => <section key={key} id={`${id}-${key}`} role="tabpanel"
          aria-labelledby={`${id}-${key}-tab`} hidden={list !== key} className="space-y-4">
          {list === key && <>{error && <p role="alert" className="text-base text-bad">{error}</p>}{panel}</>}
        </section>)}
      </div>
    </div>
  </div>;
}

function VisitScheduleSettings({ data, onSaved }: { data: ScheduleData; onSaved(settings: ScheduleData['settings']): void }) {
  const [settings, setSettings] = useState(data.settings), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current) return;
    const patch = Object.fromEntries(Object.entries(settings).filter(([key, value]) => value !== data.settings[key as keyof typeof settings]));
    if (!Object.keys(patch).length) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const result = await visitRequest('/api/inspections/schedule/settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch),
      });
      onSaved(result.settings);
    } catch { setError("Couldn't save. Check the connection and try again."); }
    finally { lock.current = false; setBusy(false); }
  };
  return <details className="rounded-lg border border-line-control p-2">
    <summary className="pressable min-h-11 cursor-pointer rounded-md px-2 py-2 text-base font-semibold focus-visible:ring-2 focus-visible:ring-gold">Visit schedule settings</summary>
    <form className="space-y-4 p-2" onSubmit={save}>
      <fieldset disabled={busy}>
        <legend>Count the next visit from:</legend>
        {([
          ['last_visit', 'From the last visit', 'Counts from when the visit happened.'],
          ['planned', 'From the planned date', 'Keeps the schedule on its original dates even when a visit is late.'],
        ] as const).map(([value, label, hint]) => <label key={value} className="flex min-h-11 items-start gap-2 py-2">
          <input type="radio" className="mt-1" name="countFrom" checked={settings.countFrom === value} onChange={() => setSettings({ ...settings, countFrom: value })} />
          <span>{label}<span className="block text-sm text-ink-soft">{hint}</span></span>
        </label>)}
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Mashgichim can also visit companies not assigned to them</legend>
        {[true, false].map(value => <label key={String(value)} className="flex min-h-11 items-start gap-2 py-2">
          <input type="radio" className="mt-1" name="seeAll" checked={settings.mashgichimSeeAll === value} onChange={() => setSettings({ ...settings, mashgichimSeeAll: value })} />
          {value ? 'Yes — mashgichim can see and visit all companies' : 'No — mashgichim can only see and visit companies assigned to them'}
        </label>)}
      </fieldset>
      {error && <p role="alert" className="text-bad">{error}</p>}
      <button type="submit" className={sourceButton} disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
    </form>
  </details>;
}
