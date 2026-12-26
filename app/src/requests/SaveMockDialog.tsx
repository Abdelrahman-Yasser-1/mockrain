import { useState } from 'react';

import type { RunnerSavedScenario } from '../api/admin-api.gen';
import { AdminError } from '../api/client';
import { errorMessage } from '../lib/errors';
import { Modal } from '../ui/Modal';

export type SaveMockDialogProps = Readonly<{
  /** What the request was, for the dialog's text (`POST /v1/checkout`). */
  target: string;
  suggested: string;
  save: (name: string, replace: boolean) => Promise<RunnerSavedScenario>;
  onClose: () => void;
}>;

/** The engine's built-in responses (`shared/scenarios.ts`), whose names a saved response can't take. */
const BUILT_IN = new Set([
  'notFound',
  'unauthorized',
  'forbidden',
  'rateLimited',
  'serverError',
  'unavailable',
  'slow',
]);

/**
 * Saves a response as one of the responses of the route that this request reaches (R8), so the route can send it again
 * later. The engine finds the route from the method and URL.
 */
export function SaveMockDialog({ target, suggested, save, onClose }: SaveMockDialogProps) {
  const [name, setName] = useState(suggested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const [saved, setSaved] = useState<RunnerSavedScenario | null>(null);
  const trimmed = name.trim();
  const problem =
    trimmed === ''
      ? 'Give the response a name.'
      : trimmed.length > 100
        ? 'A name is at most 100 characters.'
        : BUILT_IN.has(trimmed)
          ? `“${trimmed}” is a built-in response. Pick another name.`
          : null;
  const submit = (replace: boolean) => {
    setBusy(true);
    setError(null);
    save(trimmed, replace).then(
      (result) => {
        setBusy(false);
        setSaved(result);
      },
      (failure: unknown) => {
        setBusy(false);
        if (failure instanceof AdminError && failure.status === 409) setExists(true);
        else setError(errorMessage(failure));
      },
    );
  };
  if (saved !== null)
    return (
      <Modal title="Saved as a response" onClose={onClose}>
        <div className="stack">
          <p>
            The route <code>{saved.endpointId}</code> now has the response{' '}
            <code>{saved.name}</code>
            {saved.created ? '' : ' (replaced)'}. Make it the active response in Routes, and the route sends it.
          </p>
          {saved.droppedHeaders.length > 0 && (
            <p className="runner-muted">
              Left out: {saved.droppedHeaders.join(', ')}. The backend sets these itself, or they
              describe the server or a session.
            </p>
          )}
          <div className="actions">
            <button type="button" className="primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </Modal>
    );
  return (
    <Modal title="Save as response" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (problem === null) submit(false);
        }}
      >
        <p className="runner-muted">
          The status, the headers worth keeping and the JSON body become a response of the route for{' '}
          {target}.
        </p>
        <label>
          Name of the response
          <input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setExists(false);
            }}
          />
        </label>
        {problem !== null && name !== '' && (
          <p className="runner-muted" role="status">
            {problem}
          </p>
        )}
        {exists && (
          <p role="alert">
            That route already has a response named “{trimmed}”. Replace it, or pick another
            name.
          </p>
        )}
        {error !== null && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          {exists ? (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => {
                submit(true);
              }}
            >
              Replace
            </button>
          ) : (
            <button type="submit" className="primary" disabled={problem !== null || busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
