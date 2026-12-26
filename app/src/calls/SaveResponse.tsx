import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { RunnerSavedScenario } from '../api/admin-api.gen';
import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { RequestEntry } from '../api/types';
import { keys } from '../hooks/lb';
import { SaveMockDialog } from '../requests/SaveMockDialog';
import { holdsHidden, scenarioBlock, scenarioRequest, suggestedScenario } from '../traffic/detail';
import { servedBy } from '../traffic/traffic';

/** Whether the route that sent this response can keep it: a capture route, the real API or no route cannot. */
const fromRoute = (entry: RequestEntry): boolean => servedBy(entry) === 'mock' && entry.matchedBy !== undefined && entry.method.toUpperCase() !== 'WS';

/** What a person should know about Save as response for this call. */
export function saveNotes(entry: RequestEntry): string[] {
  if (!fromRoute(entry)) return [];
  const block = scenarioBlock(entry);
  if (block !== null) return [block];
  return holdsHidden(entry.res.body) ? ['Save as response keeps the fields that the log hides as [REDACTED].'] : [];
}

/** Keeps the response of a call as one of the responses of its route. Shows nothing where that is not possible. */
export function SaveResponse({ backend, entry }: Readonly<{ backend: string; entry: RequestEntry }>) {
  const api = useApi();
  const queries = useQueryClient();
  const [saving, setSaving] = useState(false);
  if (!fromRoute(entry) || scenarioBlock(entry) !== null) return null;
  const save = async (name: string, replace: boolean): Promise<RunnerSavedScenario> => {
    const saved = await adminSend<RunnerSavedScenario>(api, backend, 'POST', '/runner/save-scenario', scenarioRequest(entry, name, replace));
    void queries.invalidateQueries({ queryKey: keys.of(backend) });
    return saved;
  };
  return (
    <>
      <button type="button" onClick={() => { setSaving(true); }}>Save as response</button>
      {saving ? <SaveMockDialog target={`${entry.method} ${entry.url}`} suggested={suggestedScenario(entry)} save={save} onClose={() => { setSaving(false); }} /> : null}
    </>
  );
}
