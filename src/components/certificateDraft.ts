import type { Venue } from '../types';

type Place = { name: string; address: string; group: string; companyId?: string };
type Directory = { places: Place[]; warnings: string[] };
type Read = (path: string, init: RequestInit) => Promise<Response>;

// These two admin APIs are scoped by the authenticated agency. Never copy
// contacts, fees, credentials, product data or inspection details to the frame.
export async function certificateDirectory(read: Read, agencyId: string): Promise<Directory> {
  const directories = [
    { path: '/api/factories', field: 'companies', label: 'Factories' },
    { path: '/api/food-service', field: 'places', label: 'Food service' },
  ];
  const results = await Promise.all(directories.map(async ({ path, field, label }) => {
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 10000);
    const places: Place[] = [];
    const warnings: string[] = [];
    try {
      const response = await read(path, { signal: abort.signal, cache: 'no-store' });
      if (!response.ok) throw new Error();
      const body = await response.json();
      if (body.agencyId != null && body.agencyId !== agencyId) throw new Error();
      const state = body.status?.status ?? body.status;
      if (!Array.isArray(body[field]) || state === 'never' || state === 'recovering') throw new Error();
      if (['stale', 'backup', 'error'].includes(state)) warnings.push(label + ' may be out of date.');
      for (const row of body[field]) {
        if (!row || row.archived || row.removalPending || typeof row.name !== 'string' || !row.name.trim()) continue;
        if (row.agencyId != null && row.agencyId !== agencyId) continue;
        places.push({
          name: row.name.trim(),
          address: typeof row.address === 'string' ? row.address.trim() : '',
          group: label,
          ...((field === 'companies' || row.source === 'connected') && typeof row.id === 'string' && row.id &&
            { companyId: row.id }),
        });
      }
      places.sort((a,b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address));
    } catch {
      warnings.push(label + ' unavailable. Check the connection and reopen the studio.');
    } finally {
      clearTimeout(timeout);
    }
    return { places, warnings };
  }));
  return { places: results.flatMap(r => r.places), warnings: results.flatMap(r => r.warnings) };
}

// Compare display labels only. The directory owns the certificate spelling.
function words(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function company(value: string) {
  return words(value).replace(/^the /, '');
}

function street(value: string) {
  // A venue can have a department or building label ahead of its street.
  return words(value).replace(/^.*?\b(?=\d)/, '')
    .replace(/\bavenue\b/g, 'ave').replace(/\bstreet\b/g, 'st').replace(/\broad\b/g, 'rd');
}

function represented(venue: Venue, directory: Place[]) {
  const name = company(venue.name);
  if (!name) return false;
  const address = street(venue.address || '');
  const numbered = /^\d/.test(address);
  const matches = directory.filter(p => {
    const other = company(p.name);
    if (!other) return false;
    const location = street(p.address);
    if (numbered && /^\d/.test(location)) {
      if (address !== location) return false;
      // Only match a department suffix at the same complete street address.
      return name === other || (other.length >= 4 && name.startsWith(other + ' ') &&
        /\s[-–—:]\s/.test(venue.name) && company(venue.name.split(/\s[-–—:]\s/)[0]) === other);
    }
    return name === other && (!address || /^\d/.test(location));
  });
  return matches.length === 1;
}

export function studioDocument(
  template: string,
  agencyId: string,
  agency: { name: string; contactPhone: string },
  shortCode: string,
  venues: readonly Venue[],
  directory: Directory = { places: [], warnings: [] },
): string {
  if (!agencyId || !template.includes('__SHUTFEY_CONTEXT__')) throw new Error('Missing studio context');
  const seen = new Set<string>();
  const choices: (Place & { sourceIndex?: number })[] = [];
  function add(name: string, address: string, group: string, sourceIndex?: number) {
    const key = JSON.stringify([name, address].map(s => s.trim().replace(/\s+/g, ' ').toLowerCase()));
    if (!name.trim() || seen.has(key)) return;
    seen.add(key);
    choices.push({ name, address, group, sourceIndex });
  }
  directory.places.forEach((p, i) => add(p.name, p.address, p.group, p.companyId ? i : undefined));
  const imported = choices.slice();
  for (const v of venues) {
    if (v.agencyId === agencyId && v.name && !represented(v, imported)) {
      add(v.name, v.address || '', 'Shutfey venues');
    }
  }
  const payload = {
    agencyId, name: agency.name, code: shortCode, phone: agency.contactPhone,
    venues: choices, warnings: directory.warnings,
  };
  return template.replace('__SHUTFEY_CONTEXT__', () => JSON.stringify(payload).replace(/</g, '\\u003c'));
}

export async function certificateProducts(read: Read, directory: Directory, index: number) {
  if (!Number.isInteger(index)) throw Error();
  const place = directory.places[index];
  const id = place?.companyId;
  if (!id || id === '.' || id === '..') throw Error();
  const response = await read('/api/sources/companies/' + encodeURIComponent(id) + '/items',
    { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error();
  const body = await response.json();
  const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';
  if (clean(body.company?.name) !== place.name || clean(body.company?.address) !== place.address ||
      !Array.isArray(body.products) || !['ok','backup','stale'].includes(body.status)) throw Error();
  if (body.connectedLists?.products === false) return { error: 'Connect the Products list in Sources first.' };
  const products = body.products.map((item: Record<string, unknown>) => {
    const dpm = clean(item.dpm);
    const status = clean(item.statusRaw) || (dpm === 'dairy_equipment' ? 'DE' : dpm.charAt(0).toUpperCase() + dpm.slice(1));
    const mark = item.symbolRequired === true ? 'Symbol required' :
      item.symbolRequired === false ? 'No symbol required' : clean(item.symbolRaw);
    // The source record key is internal, not a printable product ID.
    return { name: clean(item.name), code: clean(item.code), status, mark, uid: '' };
  });
  return { products, stale: body.status !== 'ok' };
}
