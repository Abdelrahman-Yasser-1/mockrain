import { useState } from 'react';
import type { Definition, Scenarios } from '../api/types';
import { useAdminQuery } from '../hooks/lb';
import { foldersOf } from '../mocks/folders';
import { AnswerButton } from '../mocks/AnswerButton';
import { ReadFailed } from '../ui/ReadFailed';
import { Skeleton } from '../ui/Skeleton';
import { Icon } from './Icon';
import { LiveCalls, moveRow } from './LiveCalls';
import { useRequestLog } from '../hooks/useRequestLog';

type Props = {
  backend: string;
  canWrite: boolean;
  open: (id: string) => void;
  add?: () => void;
  inspect: (key: string) => void;
  traffic: () => void;
};
export function HomeBoard({ backend, canWrite, open, add, inspect, traffic }: Props) {
  const definition = useAdminQuery<Definition>(backend, '/definition', { refetchInterval: 10000 });
  const scenarios = useAdminQuery<Scenarios>(backend, '/scenarios', { refetchInterval: 3000 });
  const [folder, setFolder] = useState('');
  const [query, setQuery] = useState('');
  const log = useRequestLog(backend);
  const routes = definition.data?.endpoints ?? [];
  const groups = foldersOf(routes);
  const current = groups.find((group) => group.id === folder);
  const filtered = (current?.routes ?? routes).filter((route) =>
    (route.method + ' ' + route.path + ' ' + (route.tags ?? []).join(' '))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const base = definition.data?.basePath;
  return (
    <section className="sky-board" aria-label="Backend overview">
      {groups.length > 0 && (
        <div className="sky-folders" data-scroll-x="">
          {groups.map((group) => (
            <button
              key={group.id}
              aria-pressed={current === group}
              onClick={() => {
                setFolder(current === group ? '' : group.id);
              }}
            >
              <span className="sky-folder">
                <Icon
                  name={
                    group.routes.some((route) => route.type === 'graphql')
                      ? 'code'
                      : group.routes.some((route) => route.type === 'crud')
                        ? 'box'
                        : 'endpoints'
                  }
                />
              </span>
              <strong title={group.name}>{group.name}</strong>
              <span>
                {group.routes.length} {group.routes.length === 1 ? 'route' : 'routes'}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="sky-columns">
        <div className="sky-directory">
          <div className="sky-line">
            <h2>{current?.name ?? 'Routes'}</h2>
            {current && (
              <button
                onClick={() => {
                  setFolder('');
                }}
              >
                All routes
              </button>
            )}
            <input
              type="search"
              placeholder="Find a route"
              aria-label="Find a route"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
            />
          </div>
          {definition.isError ? (
            <ReadFailed what="The routes" error={definition.error} retry={definition.refetch} />
          ) : !definition.data ? (
            <Skeleton label="Reading the routes" variant="list" />
          ) : !routes.length ? (
            <div>
              <p>Nothing is mocked yet</p>
              {canWrite && add && (
                <button type="button" onClick={add}>
                  New route
                </button>
              )}
            </div>
          ) : null}
          {scenarios.isError && (
            <ReadFailed what="The responses" error={scenarios.error} retry={scenarios.refetch} />
          )}
          {routes.length > 0 && !filtered.length && (
            <p>
              No matching routes.{' '}
              <button
                onClick={() => {
                  setQuery('');
                  setFolder('');
                }}
              >
                Show all routes
              </button>
            </p>
          )}
          <div
            className="sky-grid"
            onKeyDown={(e) => {
              moveRow(
                e,
                e.target instanceof Element && e.target.closest('.sky-answer')
                  ? 'button.sky-answer'
                  : '.sky-open',
              );
            }}
          >
            {filtered.map((route) => (
              <div className="sky-row" key={route.id}>
                <button
                  className="sky-open"
                  aria-label={route.method + ' ' + route.path}
                  title={route.method + ' ' + route.path}
                  onClick={() => {
                    open(route.id);
                  }}
                >
                  <b className="sky-method" data-method={route.method}>
                    {route.method}
                  </b>
                  <code>{route.path}</code>
                </button>
                {scenarios.data && (
                  <AnswerButton
                    backend={backend}
                    endpoint={route}
                    scenarios={scenarios.data}
                    entries={log.entries}
                    basePath={typeof base === 'string' ? base : undefined}
                    canWrite={canWrite}
                  />
                )}
              </div>
            ))}
          </div>
          <button
            className="sky-manage"
            onClick={() => {
              document.getElementById('signal-backends-title')?.focus();
            }}
          >
            Backends and devices ↓
          </button>
        </div>
        <LiveCalls log={log} inspect={inspect} traffic={traffic} chart />
      </div>
    </section>
  );
}
