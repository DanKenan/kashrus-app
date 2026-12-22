import type { Venue } from '../types';

type Place = { name: string; address: string; group: string };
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
  const choices: Place[] = [];
  function add(name: string, address: string, group: string) {
    const key = JSON.stringify([name, address].map(s => s.trim().replace(/\s+/g, ' ').toLowerCase()));
    if (!name.trim() || seen.has(key)) return;
    seen.add(key);
    choices.push({ name, address, group });
  }
  for (const p of directory.places) add(p.name, p.address, p.group);
  for (const v of venues) {
    if (v.agencyId === agencyId && v.name) add(v.name, v.address || '', 'Shutfey venues');
  }
  const payload = {
    agencyId, name: agency.name, code: shortCode, phone: agency.contactPhone,
    venues: choices, warnings: directory.warnings,
  };
  return template.replace('__SHUTFEY_CONTEXT__', () => JSON.stringify(payload).replace(/</g, '\\u003c'));
}
