import { useCallback } from 'react';

import { useToast } from '../components';
import { errorMessage } from '../lib/errors';
import { drawnMethod, statusText, statusTone } from '../mocks/routes';

/** The method and the path of a call, as the button of its row says them. */
export function CallName({ method, path }: Readonly<{ method: string; path: string }>) {
  const drawn = drawnMethod(method.toUpperCase());
  return (
    <>
      <span className="sky-method" data-method={method.toUpperCase()}>{drawn}</span>{' '}
      <span className="call-path" title={path}>{path}</span>
      {drawn === method.toUpperCase() ? null : <>{' '}<span className="signal-sr-only">({method.toUpperCase()})</span></>}
    </>
  );
}

/** A status is always a number or a word on its colour. No status means that no response came. */
export function CallStatus({ status }: Readonly<{ status: number | undefined }>) {
  const word = status === undefined ? 'None' : status === 0 ? 'Closed' : statusText(status) || 'Response';
  return (
    <span className="call-outcome" title={word}>
      {status ? <b className={'sky-code ' + statusTone(status)}>{status}</b> : null} {word}
    </span>
  );
}

/** Copies a text and says so, or says that it could not. */
export function useCopy(): (text: string | Promise<string>, done: string) => void {
  const { addToast } = useToast();
  return useCallback(
    (text, done) => {
      void Promise.resolve(text)
        .then((value) => navigator.clipboard.writeText(value))
        .then(() => { addToast({ message: done }); })
        .catch((error: unknown) => { addToast({ message: `Could not copy: ${errorMessage(error)}`, tone: 'error' }); });
    },
    [addToast],
  );
}
