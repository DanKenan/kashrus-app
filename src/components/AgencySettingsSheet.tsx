/// <reference types="vite/client" />
import { SignatureDesk } from './CertificateSigning';
import type { Venue } from '../types';
import { certificateDirectory, certificateProducts, studioDocument } from './certificateDraft';
import React, { useEffect, useId, useRef, useState } from 'react';
import { SITE_TEXT } from '../lib/site';
import { X } from 'lucide-react';
import { apiFetch, apiWrite, sessionCredentialKey, versionFromResponse } from '../lib/api';
import { COMMON_TIME_ZONES, DEFAULT_TIME_ZONE, timeZoneLabel } from '../lib/workday';

// QA2 #27 (Don 2026-10-22): the admin's own agency settings — name, phone, time zone.
// Reads GET /api/agencies/current (admin view), saves PUT /api/agency/settings with only
// the fields that changed and the version of the response the form was filled from.
export interface AgencySettingsSaved { name: string; contactPhone: string; timeZone: string }

interface AgencySettingsSheetProps {
  certificateContext?: { agencyId: string; shortCode: string; venues: readonly Venue[] };
  isOpen: boolean;
  onClose: () => void;
  onSaved: (agency: AgencySettingsSaved) => void;
}

export const SETTINGS_CHANGED_TEXT = 'Someone else just changed the agency. Close and reopen to see the latest.';
export const SETTINGS_FALLBACK_TEXT = "Couldn't save the settings. Please try again.";

// Mount a fresh form for each opening: its response version is captured once.
export function AgencySettingsSheet(props: AgencySettingsSheetProps) {
  return props.isOpen ? <AgencySettingsForm {...props} /> : null;
}

export function AgencySettingsForm({ onClose, onSaved, certificateContext }: AgencySettingsSheetProps) {
  const [baseline, setBaseline] = useState<number | undefined>();
  const [loaded, setLoaded] = useState<AgencySettingsSaved | null>(null);
  // Domains PR B (plan 2c): the agency's id, read-only, so Don can confirm each address's agency.
  const [agencyId, setAgencyId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState(DEFAULT_TIME_ZONE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [studio, setStudio] = useState('');
  const [opening, setOpening] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const sources = useRef<Awaited<ReturnType<typeof certificateDirectory>> | null>(null);
  const openedSession = useRef<string | null>(null);
  const [signing, setSigning] = useState<React.ComponentProps<typeof SignatureDesk>['copy'] | undefined>();
  useEffect(() => {
    if (!studio) return;
    const receive = async (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== 'null' ||
          openedSession.current !== sessionCredentialKey()) return;
      if (event.data?.kind === 'administrator-signature' && event.ports[0]) {
        const port=event.ports[0], directory=sources.current;
        try {
          const place=directory?.places[event.data.index];
          if (!agencyId || !openedSession.current || !Number.isInteger(event.data.index) || !place?.companyId ||
              ['.','..'].includes(place.companyId)) throw Error();
          const response=await apiFetch('/api/sources/companies/'+encodeURIComponent(place.companyId)+'/certificate-signature',{
            method:'POST', cache:'no-store', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({agencyId,name:place.name,address:place.address}),
          });
          const result=await response.json();
          if (directory!==sources.current || openedSession.current!==sessionCredentialKey() ||
              event.source!==frame.current?.contentWindow) throw Error();
          port.postMessage(response.ok ? {image:result.image} : {error:response.status===409 ? result.error :
            'Airtable signature unavailable. Draw or upload your signature.'});
        } catch { port.postMessage({error:'Could not load the signature. Draw or upload instead.'}); }
        finally { port.close(); }
        return;
      }
      if (event.data?.kind === 'certificate-products' && event.ports[0]) {
        const port = event.ports[0];
        const directory = sources.current;
        try {
          if (!agencyId || !openedSession.current || !directory) throw Error();
          const result = await certificateProducts(apiFetch, directory, event.data.index, agencyId, event.data.selection);
          if (directory !== sources.current || openedSession.current !== sessionCredentialKey() ||
              event.source !== frame.current?.contentWindow) throw Error();
          port.postMessage(result);
        } catch {
          port.postMessage({ error: 'Could not load products. Check the connection and try again.' });
        } finally {
          port.close();
        }
        return;
      }
      if (event.data?.kind === 'certificate-template' && event.ports[0]) {
        const port = event.ports[0];
        const { action, mode, name, version, format } = event.data;
        try {
          if (!agencyId || !openedSession.current) throw new Error();
          const response = await apiFetch('/api/certificates/templates', {
            method: 'POST',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agency: agencyId, action, mode, name, version, format }),
          });
          const result = response.status === 413
            ? { error: 'Reduce the images to keep the template under 6 MB.' }
            : await response.json();
          if (openedSession.current !== sessionCredentialKey() || event.source !== frame.current?.contentWindow)
            throw new Error();
          port.postMessage(response.ok ? result : { error: result.error || 'Could not access templates.' });
        } catch {
          port.postMessage({ error: 'Check your connection and reopen the studio to access templates.' });
        } finally {
          port.close();
        }
        return;
      }
      if (event.data?.kind !== 'certificate-sign') return;
      const { image, title, slots } = event.data;
      if (typeof image !== 'string' || !image.startsWith('/9j/') || image.length > 850000 ||
          typeof title !== 'string' || !Array.isArray(slots) || !slots.length || slots.length > 2 ||
          slots.some(s => !s || typeof s.name !== 'string')) return;
      setSigning({ image, title, slots, landscape: event.data.landscape === true });
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [studio, agencyId]);
  const leaveStudio = () => {
    if (signing !== undefined) { setSigning(undefined); return; }
    if (window.confirm('Leave Certificate Studio? Download any drafts you want to keep before leaving.')) setStudio('');
  };
  async function openStudio() {
    if (!loaded || !agencyId || certificateContext?.agencyId !== agencyId || opening) return;
    setOpening(true);
    try {
      const session = sessionCredentialKey();
      const [{ default: template }, directory, pickerFont] = await Promise.all([
        import('./certificateStudio.html?raw'),
        certificateDirectory(apiFetch, agencyId),
        // The sandboxed studio cannot inherit the app's fonts. Keep the subset local.
        import('@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?inline')
          .then(font => font.default).catch(() => ''),
      ]);
      if (session !== sessionCredentialKey()) {
        setError('Your sign-in changed. Reopen agency settings to continue.');
        return;
      }
      const styled = template.replace('/* picker-font */', () => pickerFont.startsWith('data:')
        ? `@font-face{font-family:'DM Sans';font-weight:100 1000;font-display:swap;src:url("${pickerFont}") format('woff2')}`
        : '');
      sources.current = directory;
      openedSession.current = session;
      setStudio(studioDocument(styled, agencyId, loaded, certificateContext.shortCode, certificateContext.venues, directory));
    } catch {
      setError('Could not open Certificate Studio. Check your connection and try again.');
    } finally {
      setOpening(false);
    }
  }
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const nameId = useId();
  const phoneId = useId();
  const zoneId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = studio ? leaveStudio : onClose;
  const buttonClass = 'pressable min-h-11 rounded-lg border border-line-control bg-surface px-3 text-sm font-semibold text-ink hover:bg-sunken focus:outline-none focus:ring-2 focus:ring-gold/40 disabled:opacity-50';
  const fieldClass = 'min-h-11 w-full min-w-0 rounded-lg border border-line-control bg-surface px-3 text-base text-ink placeholder-ink-faint focus:outline-none focus:ring-2 focus:ring-gold/40';

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await apiFetch('/api/agencies/current');
        const version = versionFromResponse(res);
        const data: any = await res.json().catch(() => null);
        if (!res.ok || version === undefined || !data?.agency) throw new Error(data?.error || "Couldn't load the agency. Close and reopen to try again.");
        if (!active) return;
        const a = data.agency;
        const now: AgencySettingsSaved = {
          name: typeof a.name === 'string' ? a.name : '',
          contactPhone: typeof a.contactPhone === 'string' ? a.contactPhone : '',
          timeZone: typeof a.timeZone === 'string' && a.timeZone ? a.timeZone : DEFAULT_TIME_ZONE,
        };
        setAgencyId(typeof a.id === 'string' && a.id ? a.id : null);
        setLoaded(now); setName(now.name); setPhone(now.contactPhone); setZone(now.timeZone);
        setBaseline(version);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Couldn't load the agency."); }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const root = dialog.current;
    const focusable = (): HTMLElement[] => Array.from<HTMLElement>(root?.querySelectorAll<HTMLElement>(
      'iframe, button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]'
    ) || []).filter(el => !el.closest('[hidden]'));
    focusable()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeRef.current(); }
      if (event.key === 'Tab') {
        const elements = focusable();
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (!first) { event.preventDefault(); root?.focus(); }
        else if (event.shiftKey && (document.activeElement === first || !root?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !root?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    const onFocus = (event: FocusEvent) => { if (!root?.contains(event.target as Node)) (focusable()[0] || root)?.focus(); };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', onFocus);
      previous?.focus();
    };
  }, [studio, agencyId]);

  const changes: Record<string, string> = {};
  if (loaded) {
    if (name.trim() !== loaded.name) changes.name = name.trim();
    if (phone.trim() !== loaded.contactPhone) changes.contactPhone = phone.trim();
    if (zone !== loaded.timeZone) changes.timeZone = zone;
  }
  const hasChanges = Object.keys(changes).length > 0;
  const zones = COMMON_TIME_ZONES.some((z) => z.tz === zone) ? COMMON_TIME_ZONES : [{ label: zone, tz: zone }, ...COMMON_TIME_ZONES];

  const save = async () => {
    if (saving || baseline === undefined || !loaded || !hasChanges) return;
    if ('name' in changes && !changes.name) { setError('Please enter the agency name.'); return; }
    setSaving(true); setError(null);
    try {
      const result = await apiWrite<any>('/api/agency/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
        expectedVersion: baseline,
      });
      if (!result.ok) {
        const words = typeof result.data?.error === 'string' && result.data.error.trim() ? result.data.error.trim() : '';
        setError(result.status === 409 && !words ? SETTINGS_CHANGED_TEXT : result.code === 'VERSION_CONFLICT' ? SETTINGS_CHANGED_TEXT : words || SETTINGS_FALLBACK_TEXT);
        return;
      }
      const a = result.data?.agency || {};
      onSaved({
        name: typeof a.name === 'string' ? a.name : (changes.name ?? loaded.name),
        contactPhone: typeof a.contactPhone === 'string' ? a.contactPhone : (changes.contactPhone ?? loaded.contactPhone),
        timeZone: typeof a.timeZone === 'string' && a.timeZone ? a.timeZone : (changes.timeZone ?? loaded.timeZone),
      });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : SETTINGS_FALLBACK_TEXT); }
    finally { setSaving(false); }
  };

  if (studio) return <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
    className="fixed inset-0 z-50 flex flex-col bg-paper text-ink">
    <div hidden={signing !== undefined} className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2">
      <h2 id={titleId} className="text-base font-bold">Certificate Studio · Local drafts</h2>
      <button type="button" className={buttonClass} onClick={() => setSigning(null)}>Signature requests</button>
      <button type="button" aria-label="Close" className={buttonClass} onClick={leaveStudio}>Close</button>
    </div>
    <iframe ref={frame} hidden={signing !== undefined} title="Certificate draft designer" className="min-h-0 w-full flex-1 border-0"
      sandbox="allow-scripts allow-downloads allow-modals" srcDoc={studio} />
    {agencyId && signing !== undefined && <SignatureDesk agency={agencyId} session={openedSession.current}
      copy={signing} close={() => setSigning(undefined)} />}
  </div>;

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} data-agency-settings
      className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-control bg-surface p-6 text-ink e3">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={titleId} className="text-base font-bold">Agency settings</h2>
        <button type="button" aria-label="Close" onClick={onClose} className={`${buttonClass} w-11 shrink-0 px-0 inline-flex items-center justify-center`}><X className="h-5 w-5" /></button>
      </div>
      {agencyId && (
        <p data-agency-id className="mb-4 text-sm text-ink-soft break-all">
          {SITE_TEXT.agencyId}: <span className="font-mono text-ink select-all">{agencyId}</span>
        </p>
      )}
      {loaded && agencyId && certificateContext?.agencyId === agencyId && (
        <div className="mb-4">
          <button type="button" className={buttonClass} disabled={saving || opening || hasChanges} onClick={openStudio}>
            {opening ? 'Opening…' : 'Open Certificate Studio'}
          </button>
          <p className="mt-1 text-sm text-ink-soft">{hasChanges ? 'Save agency changes before opening the studio.' : 'Design and download unsigned drafts on this device.'}</p>
        </div>
      )}
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div>
          <label htmlFor={nameId} className="mb-1 block text-sm text-ink-soft">Agency name</label>
          <input id={nameId} type="text" maxLength={100} value={name} disabled={!loaded || saving} onChange={(e) => { setName(e.target.value); setError(null); }} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={phoneId} className="mb-1 block text-sm text-ink-soft">Phone</label>
          <input id={phoneId} type="tel" inputMode="tel" maxLength={30} value={phone} disabled={!loaded || saving} onChange={(e) => { setPhone(e.target.value); setError(null); }} placeholder="(860) 555-0100" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={zoneId} className="mb-1 block text-sm text-ink-soft">Time zone</label>
          <select id={zoneId} value={zone} disabled={!loaded || saving} onChange={(e) => { setZone(e.target.value); setError(null); }} className={fieldClass}>
            {zones.map((z) => <option key={z.tz} value={z.tz}>{timeZoneLabel(z.tz)}</option>)}
          </select>
          <p className="mt-1 text-sm text-ink-soft">Venues without their own time zone use this one to decide when their day starts.</p>
        </div>
        {error && <p role="alert" data-settings-error className="text-sm text-bad">{error}</p>}
        <button type="submit" disabled={!loaded || saving || !hasChanges || baseline === undefined}
          className="pressable min-h-11 w-full rounded-xl bg-gold-deep px-4 text-base font-semibold text-paper focus:outline-none focus:ring-2 focus:ring-gold/40 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
    </div>
  </div>;
}
