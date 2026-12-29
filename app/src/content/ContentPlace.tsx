import { useInitialPath } from '../yard/browserHistory';
import { useState } from 'react';

import type { BackendStatus } from '../api/types';
import { useLeave } from '../hooks/unsaved';
import { ContentEntries } from './ContentEntries';
import { ContentTypes } from './ContentTypes';
import { Languages } from './Languages';
import { MediaScreen } from './MediaScreen';
import { SectionList } from './SectionList';

import './content.css';

const PARTS = [
  { id: 'entries', label: 'Entries' },
  { id: 'types', label: 'Content types' },
  { id: 'languages', label: 'Languages' },
  { id: 'media', label: 'Media' },
] as const;

/**
 * The Content place (D1, D6, D7, T17.W6): the entries a backend serves, their types, the languages, and its files. A file
 * that a record uses leads to that record's table, which is in Data: `onOpenTable` opens it.
 */
export function ContentPlace({ backend, onOpenTable }: Readonly<{ backend: BackendStatus; onOpenTable: (table: string) => void }>) {
  const leave = useLeave();
  const [restored] = useInitialPath();
  const [part, setPart] = useState<(typeof PARTS)[number]['id']>(() => PARTS.find(item => item.id === restored)?.id ?? 'entries');
  if (backend.state !== 'running') {
    return (
      <div className="content-stopped">
        <h2>Content</h2>
        <p>{`Entries and media are read from ${backend.name} while it runs. Start it to see and edit them.`}</p>
      </div>
    );
  }
  return (
    <div className="content-place">
      <SectionList
        title="Content"
        groups={[
          {
            sections: PARTS.map((item) => ({
              ...item,
              current: item.id === part,
              onOpen: () => {
                // Another section closes an open entry, so the window asks first when it has unsaved changes.
                if (item.id !== part) leave(() => { setPart(item.id); });
              },
            })),
          },
        ]}
      />
      <div className="content-main">
        {part === 'entries' ? (
          <ContentEntries backend={backend.path} />
        ) : part === 'types' ? (
          <ContentTypes backend={backend.path} />
        ) : part === 'languages' ? (
          <Languages backend={backend.path} />
        ) : (
          <MediaScreen
            backend={backend}
            onOpen={(use) => {
              if (use.kind === 'record') onOpenTable(use.collection);
              else setPart('entries');
            }}
          />
        )}
      </div>
    </div>
  );
}
