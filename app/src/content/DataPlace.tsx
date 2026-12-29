import { useInitialPath, usePageItem } from '../yard/browserHistory';
import { useContext, useState, type ReactNode } from 'react';

import type { BackendStatus, CollectionDef } from '../api/types';
import { atLeast } from '../api/team';
import { EmptyState } from '../components';
import { GuideContext } from '../guide/context';
import { useAdminQuery, useRefresh } from '../hooks/lb';
import { useRole, Write } from '../hooks/team';
import { useLeave } from '../hooks/unsaved';
import { Skeleton } from '../ui/Skeleton';
import { SectionList } from './SectionList';
import { NewTableDialog } from './TableDialogs';
import { TablesScreen } from './TablesScreen';
import { APP_USERS } from './appUsers';
import { UsersScreen } from './UsersScreen';
import { ReadFailed } from '../ui/ReadFailed';

import './content.css';

/** What is open: Users and tokens, or a table by its name. */
type Part = Readonly<{ kind: 'users' } | { kind: 'table'; name: string }>;

function RunningData({ backend, initialTable: requested }: Readonly<{ backend: BackendStatus; initialTable?: string }>) {
  const collections = useAdminQuery<CollectionDef[]>(backend.path, '/collections');
  const refresh = useRefresh(backend.path);
  const showGuide = useContext(GuideContext);
  const canWrite = atLeast(useRole(), 'editor');
  const leave = useLeave();
  const [restored] = useInitialPath();
  const initialTable = requested ?? restored;
  const [chosen, setChosen] = useState<Part | null>(initialTable === undefined ? null : initialTable === APP_USERS ? { kind: 'users' } : { kind: 'table', name: initialTable });
  const [adding, setAdding] = useState(false);
  const tables = collections.data ?? [];
  /** The first table shows until something is chosen, and when the chosen one is gone. */
  const table = chosen?.kind === 'users' ? undefined : (tables.find((item) => item.name === chosen?.name) ?? tables[0]);

  usePageItem(collections.data && !table && chosen?.kind !== 'users' ? '' : undefined);

  /** Another section closes this one's open record, so the window asks first when it has unsaved changes. */
  const choose = (part: Part) => {
    if (part.kind === 'users' ? chosen?.kind === 'users' : part.name === table?.name) return;
    leave(() => {
      setChosen(part);
    });
  };

  let body: ReactNode;
  if (collections.isError) body = <ReadFailed what="The tables" error={collections.error} retry={collections.refetch} />;
  else if (collections.data === undefined) body = <Skeleton label="Reading the tables" variant="list" />;
  else if (chosen?.kind === 'users') body = <UsersScreen backend={backend.path} />;
  else if (table !== undefined) body = <TablesScreen key={table.name} backend={backend.path} table={table} tables={tables.map((item) => item.name)} />;
  else {
    body = (
      <EmptyState
        title="No tables yet"
        text="A table holds the records your app reads and writes, like products or orders. Its routes serve them."
        {...(canWrite ? { primaryAction: { label: 'New table', onClick: () => { setAdding(true); } } } : {})}
        secondaryAction={{ label: 'Learn more', onClick: () => { showGuide('data'); } }}
      />
    );
  }

  return (
    <div className="content-place">
      <SectionList
        title="Data"
        action={
          <Write>
            <button type="button" className="ghost content-add" aria-label="New table" onClick={() => { setAdding(true); }}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg></button>
          </Write>
        }
        groups={[
          {
            title: 'Tables',
            sections: tables.map((item) => ({ id: item.name, label: item.name, count: item.rows ?? 0, current: item === table, onOpen: () => { choose({ kind: 'table', name: item.name }); } })),
          },
          { title: 'Sign-in', sections: [{ id: 'users', label: 'Users and tokens', current: chosen?.kind === 'users', onOpen: () => { choose({ kind: 'users' }); } }] },
        ]}
      />
      <div className="content-main">{body}</div>
      {adding ? (
        <NewTableDialog
          backend={backend.path}
          onClose={() => { setAdding(false); }}
          onCreated={(name) => {
            setAdding(false);
            choose({ kind: 'table', name });
            void refresh();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * The Data place (D1, D2, D5, T17.W2): the tables of one backend, and its users and tokens. They come from the engine's
 * admin API, so a stopped backend shows one line; the window's notice above it has Start. `initialTable` opens on that
 * table, as when a route asks for the table it reads.
 */
export function DataPlace({ backend, initialTable }: Readonly<{ backend: BackendStatus; initialTable?: string }>) {
  if (backend.state !== 'running') {
    return (
      <div className="content-stopped">
        <h2>Data</h2>
        <p>{`Tables and users are read from ${backend.name} while it runs. Start it to see and edit them.`}</p>
      </div>
    );
  }
  return <RunningData backend={backend} {...(initialTable === undefined ? {} : { initialTable })} />;
}
