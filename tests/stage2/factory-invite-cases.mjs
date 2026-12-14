import assert from 'node:assert/strict';
import { acceptNew } from './invite-helpers.mjs';

// Reuse test 121's connected source with two factories and a restaurant.
export async function factoryInviteCases(baseUrl, ctx, { api, agencyId, venueId }) {
  const factoryIds = ['recBrook', 'recHarbor'];
  const pool = { role: 'mashgiach', pool: true };
  let n = 0;
  const create = async (fields, who = 'admin', path = '/api/users') => api(who, 'POST', path, {
    email: `factory-${++n}@test.local`, name: 'Factory member', expectedVersion: await ctx.getVersion(), ...fields,
  });
  const accept = async (fields, path) => {
    const invite = await create(fields, 'admin', path);
    assert.equal(invite.status, 201, JSON.stringify(invite.json));
    const result = await acceptNew(baseUrl, invite.json.link.split('#t=')[1]);
    assert.equal(result.status, 200, JSON.stringify(result.json));
    return (await ctx.getDoc()).users.find(u => u.email === invite.json.invite.email);
  };
  const schedule = async () => (await api('admin', 'GET', '/api/inspections/schedule')).json.companies;
  const company = async id => (await schedule()).find(c => c.id === id);

  for (const invalid of [['unknown'], ['recCedar'], [42], 'recBrook', Array(51).fill('recBrook')]) {
    assert.equal((await create({ ...pool, factoryIds: invalid })).json.code, 'INVITE_FACTORIES_INVALID');
  }
  assert.equal((await create({ ...pool, factoryIds }, 'foreign')).json.code, 'INVITE_FACTORIES_INVALID');
  assert.equal((await create({ role: 'manager', venueIds: [venueId], factoryIds })).json.code, 'INVITE_FACTORIES_INVALID');
  assert.deepEqual((await api('coord', 'GET', '/api/food-service')).json.candidates, []);

  const member = await accept({ ...pool, factoryIds });
  assert.equal(member.noHomeVenue, true);
  assert.deepEqual(member.venueAccess, []);
  for (const id of factoryIds) assert.deepEqual((await company(id)).mashgiachIds, [member.id]);
  const coord = await accept({ role: 'coordinator', venueIds: [venueId], factoryIds: ['recBrook'] }, '/api/agency/invites');
  assert.deepEqual((await company('recBrook')).coordinatorIds, [coord.id]);
  assert.deepEqual((await company('recBrook')).mashgiachIds, [member.id]);
  const before = await schedule();
  const legacy = await accept({ role: 'mashgiach', venueIds: [venueId] });
  assert.equal(legacy.venueId, venueId);
  assert.deepEqual(await schedule(), before);

  const users = Array.from({ length: 20 }, (_, i) => ({
    id: `full-${i}`, agencyId, venueId, name: 'Team member', role: 'mashgiach', email: `full-${i}@test.local`,
  }));
  assert.equal((await ctx.api('POST', '/api/__test__/inject-fixture', { users })).status, 200);
  const full = users.map(u => u.id);
  assert.equal((await api('admin', 'PUT', '/api/inspections/schedule/companies/recBrook/people',
    { mashgiachIds: full, coordinatorIds: [coord.id] })).status, 200);
  const next = await accept({ ...pool, factoryIds });
  assert.deepEqual((await company('recBrook')).mashgiachIds, full);
  assert.deepEqual((await company('recHarbor')).mashgiachIds, [member.id, next.id]);
}
