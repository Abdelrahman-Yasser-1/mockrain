import { atLeast } from '../api/team';
import { useRole } from '../hooks/team';
import { ErrorNote } from '../ui/bits';
import { Skeleton } from '../ui/Skeleton';

import { HistoryView } from './HistoryView';
import type { HandedEntry } from './model';
import { useHistory } from './useHistory';
import './requests.css';

/** The History place (T17.W2): every request sent from this backend. `onOpen` opens one in Requests, or saves it there. */
export function HistoryPlace({ backend, onOpen }: Readonly<{ backend: string; onOpen: (handed: HandedEntry) => void }>) {
  const canWrite = atLeast(useRole(), 'editor');
  const { entries, error, copyCurl, clear } = useHistory(backend);
  if (error !== null) return <ErrorNote error={error} />;
  if (entries === undefined) return <Skeleton label="Reading the history" variant="table" />;
  return (
    <HistoryView
      entries={entries}
      canWrite={canWrite}
      onRestore={(entry) => {
        onOpen({ entry, save: false });
      }}
      onSave={(entry) => {
        onOpen({ entry, save: true });
      }}
      copyCurl={copyCurl}
      onClear={clear}
    />
  );
}
