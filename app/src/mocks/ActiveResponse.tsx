import { useMutation } from '@tanstack/react-query';
import { useId } from 'react';

import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { EndpointDef, Scenarios } from '../api/types';
import { useToast } from '../components/Toast';
import { errorMessage } from '../lib/errors';
import { RadioGroup } from '../ui/controls';
import { BUILT_IN_RESPONSES, statusTone } from './routes';

/** The choice that pins nothing, so the route's rules pick the answer. No saved response can have this name. */
const MATCHING = '\u0000matching';

/** The built-ins every route offers in one click, as in the design; another one shows while it is the pinned one. */
const OFFERED = ['notFound', 'rateLimited', 'serverError'];

/**
 * The active response (T17.S3), like Postman's saved responses: one row with Normal, the route's own saved
 * responses and the built-in Not found, Rate limited and Server error, each with its status. Choosing one pins it
 * through `/scenarios/:id` at once, with Undo; Normal lets the route's rules decide again.
 */
export function ActiveResponse({
  backend,
  endpoint,
  scenarios,
  canWrite,
  onSaved,
}: Readonly<{
  backend: string;
  endpoint: EndpointDef;
  scenarios: Scenarios | undefined;
  canWrite: boolean;
  onSaved: () => Promise<void>;
}>) {
  const api = useApi();
  const { addToast } = useToast();
  const name = useId();
  const id = encodeURIComponent(endpoint.id);
  const route = `${endpoint.method} ${endpoint.path}`;
  const pin = useMutation({
    mutationFn: (scenario: string | null) =>
      scenario === null
        ? adminSend(api, backend, 'DELETE', `/scenarios/${id}`)
        : adminSend(api, backend, 'PUT', `/scenarios/${id}`, { name: scenario }),
    onSettled: onSaved,
  });
  const own = Object.entries(endpoint.scenarios ?? {}).map(([key, scenario]) => ({ key, label: key, status: scenario.status }));
  const live = scenarios?.active[endpoint.id];
  const builtIns = Object.entries(BUILT_IN_RESPONSES)
    .filter(([key]) => !own.some((item) => item.key === key) && (OFFERED.includes(key) || key === live))
    .map(([key, item]) => ({ key, label: item.label, status: item.status }));
  const choices = [...own, ...builtIns];
  const value = live !== undefined && choices.some((item) => item.key === live) ? live : MATCHING;
  const labelOf = (key: string) => choices.find((item) => item.key === key)?.label ?? key;
  const normalStatus = endpoint.type === 'static' ? endpoint.status : undefined;
  const choose = (next: string) => {
    if (next === value) return;
    const previous = value;
    pin.mutate(next === MATCHING ? null : next, {
      onSuccess: () => {
        addToast({
          message:
            next === MATCHING
              ? `${route} answers normally again.`
              : `Your app now gets ${labelOf(next)} from ${route}.`,
          duration: 8000,
          undo: {
            label: 'Undo',
            onClick: () => {
              pin.mutate(previous === MATCHING ? null : previous);
            },
          },
        });
      },
      onError: (error) => {
        addToast({ message: errorMessage(error), tone: 'error' });
      },
    });
  };
  return (
    <div className="mocks-active">
      <span className="mocks-active-label" aria-hidden="true">
        Active response
      </span>
      <RadioGroup
        name={name}
        variant="segmented"
        label={`Active response for ${route}`}
        value={value}
        disabled={!canWrite || pin.isPending}
        onChange={choose}
        options={[
          {
            value: MATCHING,
            ariaLabel: normalStatus === undefined ? 'Normal' : `Normal, status ${String(normalStatus)}`,
            label: (
              <>
                Normal
                {normalStatus !== undefined && <span className={`mocks-active-status ${statusTone(normalStatus)}`}>{normalStatus}</span>}
              </>
            ),
          },
          ...choices.map((item) => ({
            value: item.key,
            ariaLabel: item.status === undefined ? item.label : `${item.label}, status ${String(item.status)}`,
            label: (
              <>
                {item.label}
                {item.status !== undefined && <span className={`mocks-active-status ${statusTone(item.status)}`}>{item.status}</span>}
              </>
            ),
          })),
        ]}
      />
    </div>
  );
}
