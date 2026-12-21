import type { Venue } from '../types';

// One immutable snapshot per opening. Never serialize the user, contacts or full venue record.
export function studioDocument(
  template: string,
  agencyId: string,
  agency: { name: string; contactPhone: string },
  shortCode: string,
  venues: readonly Venue[],
): string {
  if (!agencyId || !template.includes('__SHUTFEY_CONTEXT__')) throw new Error('Missing studio context');
  const payload = {
    agencyId, name: agency.name, code: shortCode, phone: agency.contactPhone,
    venues: venues
      .filter(v => v.agencyId === agencyId && v.name)
      .map(v => ({ name: v.name, address: v.address || '' })),
  };
  // JSON is embedded in a non-executable script element. Escape end tags and
  // use a callback so dollar sequences in business names remain literal.
  return template.replace('__SHUTFEY_CONTEXT__', () => JSON.stringify(payload).replace(/</g, '\\u003c'));
}
