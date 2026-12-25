import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { alerts, mine } from './crud-helpers.ts';
import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const routes = [
  mine({ path: '/unread', method: 'GET', action: 'list', where: { read: false } }),
  mine({ path: '/alerts/:id', method: 'PATCH', action: 'update', set: { read: true } }),
  mine({ path: '/reads', method: 'GET', action: 'values', field: 'read' }),
];
const saved = (dir: string): Record<string, unknown>[] => (JSON.parse(readFileSync(join(dir, 'backend.json'), 'utf8')) as { endpoints: Record<string, unknown>[] }).endpoints;

describe('N4: changing a field that a route names', () => {
  it('renames it in where, set, field and ownerField too', async () => {
    const { dir, backend } = await serve(alerts(routes));
    await backend.manager.renameField('alerts', 'read', 'seen');
    await backend.manager.renameField('alerts', 'owner', 'person');
    expect(saved(dir).slice(1)).toMatchObject([{ where: { seen: false }, ownerField: 'person' }, { set: { seen: true }, ownerField: 'person' }, { field: 'seen' }]);
    expect(saved(dir)[1]).not.toHaveProperty('where.read');
  });

  it('does not remove it while a route needs it, because the route would then show or change other rows', async () => {
    const { dir, backend } = await serve(alerts(routes));
    await expect(backend.manager.removeField('alerts', 'read', { confirm: true })).rejects.toThrow('endpoints[1].where.read: Collection "alerts" has no field "read".');
    expect(saved(dir)[1]).toMatchObject({ where: { read: false } });
  });
});
