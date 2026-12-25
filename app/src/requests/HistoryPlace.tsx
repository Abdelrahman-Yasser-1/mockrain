import { atLeast } from '../api/team';
import { useRole } from '../hooks/team';
import { ErrorNote } from '../ui/bits';
import { Skeleton } from '../ui/Skeleton';

import type { Handover } from './handover';
import { HistoryView } from './HistoryView';
import { useHistory } from './useHistory';
import './requests.css';

/** The History place (T17.W2): every request sent from this backend. `onOpen` opens one in Requests, or saves it there. */
export function HistoryPlace({ backend, onOpen }: Readonly<{ backend: string; onOpen: (handover: Handover) => void }>) {
  const canWrite = atLeast(useRole(), 'editor');
  const { entries, error, copyCurl, clear } = useHistory(backend);
  if (error !== null) return <ErrorNote error={error} />;
  if (entries === undefined) return <Skeleton label="Reading the history" variant="table" />;
  return (
    <HistoryView
      entries={entries}
      canWrite={canWrite}
      onRestore={(entry) => {
        onOpen({ backend, entry, save: false });
      }}
      onSave={(entry) => {
        onOpen({ backend, entry, save: true });
      }}
      copyCurl={copyCurl}
      onClear={clear}
    />
  );
}
