import { useInitialPath, usePagePath } from '../yard/browserHistory';
import { useEffect, useMemo, useRef, useState } from 'react';

import { adminGet, adminSend } from '../api/client';
import { useApi } from '../api/context';
import type { ContentConfig, Definition } from '../api/types';
import { CallTable, type CallColumn } from '../calls/CallTable';
import { ConfirmDialog } from '../components';
import { useAdminQuery, useRefresh } from '../hooks/lb';
import { Write } from '../hooks/team';
import { useLossFlow } from '../hooks/useLossFlow';
import { ErrorNote } from '../ui/bits';
import { LossDialog } from '../ui/LossDialog';
import { Skeleton } from '../ui/Skeleton';
import { directionOf, localeName, localeProblem, withLocales } from './entries';
import { PageHead } from './PageHead';
import { neighbourOf } from './rows';

/** `focus` is the row that takes the focus once the change is saved. */
type Change = Readonly<{ locales: readonly string[]; defaultLocale: string; done: string; focus?: string | null }>;
const keyOf = (code: string): string => code;
const DIRECTIONS = { ltr: 'Left to right', rtl: 'Right to left' } as const;

/** D7: the languages that content is written in, with their direction and the default. Every content type shares them. */
export function Languages({ backend }: Readonly<{ backend: string }>) {
  const api = useApi();
  const refresh = useRefresh(backend);
  const config = useAdminQuery<ContentConfig>(backend, '/content/config');
  const [parent, detail] = useInitialPath();
  const [open, setOpen] = useState<string | null>(parent === 'languages' && detail ? detail : null);
  usePagePath(true, 'languages', open ?? '');
  const [goTo, setGoTo] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const change = useRef<Change | null>(null);
  const add = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const wasAdding = useRef(false);

  // The form takes the place of its button, and the button gets the focus back.
  useEffect(() => {
    if (adding) field.current?.focus();
    else if (wasAdding.current) add.current?.focus();
    wasAdding.current = adding;
  }, [adding]);

  const closeForm = () => { setAdding(false); setCode(''); setProblem(null); };
  const flow = useLossFlow(
    async (confirm) => {
      const wanted = change.current;
      if (wanted === null) return;
      const definition = await adminGet<Definition>(api, backend, '/definition');
      await adminSend(api, backend, 'PUT', `/definition${confirm ? '?confirm=true' : ''}`, withLocales(definition, wanted.locales, wanted.defaultLocale));
    },
    () => {
      const focus = change.current?.focus;
      setNote(change.current?.done ?? null);
      change.current = null;
      closeForm();
      if (focus !== undefined) setOpen(null);
      void refresh().then(() => { if (focus !== undefined) setGoTo(focus); });
    },
  );
  /** Saves the languages through the definition. Removing one that holds text asks again, with the engine's list. */
  const run = (next: Change) => {
    change.current = next;
    setNote(null);
    setProblem(null);
    void flow.start();
  };

  const settings = config.data;
  const defaultLocale = settings?.defaultLocale;
  const columns = useMemo<readonly CallColumn<string>[]>(
    () => [
      { id: 'code', label: 'Code', main: true, cell: keyOf },
      { id: 'language', label: 'Language', cell: (locale) => <span lang={locale} dir={directionOf(locale)}>{localeName(locale)}</span> },
      { id: 'direction', label: 'Direction', cell: (locale) => DIRECTIONS[directionOf(locale)] },
      { id: 'default', label: 'Default', cell: (locale) => (locale === defaultLocale ? <span className="content-default">Default</span> : null) },
    ],
    [defaultLocale],
  );

  return (
    <section className="content-table content-page" aria-labelledby="languages-title">
      <PageHead id="languages-title" title="Languages" count={settings === undefined ? undefined : `${String(settings.locales.length)} ${settings.locales.length === 1 ? 'language' : 'languages'}`} line="Every content type shares these languages. Text in a right-to-left language is typed right to left.">
        {adding || settings === undefined ? null : <Write><button ref={add} type="button" className="primary" onClick={() => { setAdding(true); setNote(null); }}>Add language</button></Write>}
      </PageHead>
      {adding && settings !== undefined ? (
        <form
          className="content-filters"
          onSubmit={(event) => {
            event.preventDefault();
            if (flow.busy) return;
            const value = code.trim();
            const wrong = localeProblem(value, settings.locales);
            if (wrong === null) run({ locales: [...settings.locales, value], defaultLocale: settings.defaultLocale, done: `Added ${value}. Entries can be written in it now.` });
            else setProblem(wrong);
          }}
          onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); closeForm(); } }}
        >
          <label className="content-code">
            <span className="sr-only">Language code</span>
            <input ref={field} value={code} placeholder="fr or pt-BR" aria-invalid={problem !== null} aria-describedby={problem === null ? undefined : 'language-problem'} onChange={(event) => { setCode(event.target.value); setProblem(null); }} />
          </label>
          <button type="submit" className="primary" aria-disabled={flow.busy}>Add</button>
          <button type="button" className="ghost" onClick={closeForm}>Cancel</button>
        </form>
      ) : null}
      {problem === null ? null : <p id="language-problem" className="error content-line" role="alert">{problem}</p>}
      {note === null ? null : <p className="ok content-line" role="status">{note}</p>}
      <ErrorNote error={flow.error ?? config.error} />
      <div className="content-rows">
        {settings === undefined ? (
          config.isError ? null : <Skeleton label="Reading the languages" variant="list" />
        ) : (
          <CallTable
            label="Languages"
            className="calls-languages"
            rows={settings.locales}
            keyOf={keyOf}
            columns={columns}
            open={open}
            onOpen={(key) => { setGoTo(null); setOpen(key); }}
            detailLabel={`Language ${open ?? ''}`}
            detail={(locale) => (
              <div className="content-opened">
                {locale === settings.defaultLocale ? (
                  <p className="call-quiet">Text that is missing in another language is shown in this one. Make another language the default to remove it.</p>
                ) : (
                  <>
                    <p className="call-quiet">{`Text that is missing in ${locale} is shown in ${settings.defaultLocale}, the default.`}</p>
                    <Write>
                      <div className="call-actions">
                        <button type="button" aria-disabled={flow.busy} onClick={() => { if (!flow.busy) run({ locales: settings.locales, defaultLocale: locale, done: `${locale} is the default now. Missing text is shown in it.`, focus: locale }); }}>Make default</button>
                        <button type="button" className="ghost bad" aria-disabled={flow.busy} onClick={() => { if (!flow.busy) setRemoving(locale); }}>Remove…</button>
                      </div>
                    </Write>
                  </>
                )}
              </div>
            )}
            goTo={goTo}
          />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={`Remove the language ${removing ?? ''}?`}
        description={`Every content type stops offering ${removing ?? ''}, and what was written in it is deleted.`}
        confirmLabel="Remove language"
        cancelLabel="Cancel"
        danger
        onCancel={() => { setRemoving(null); }}
        onConfirm={() => {
          if (removing === null || settings === undefined) return;
          const locale = removing;
          setRemoving(null);
          run({ locales: settings.locales.filter((item) => item !== locale), defaultLocale: settings.defaultLocale, done: `Removed ${locale}.`, focus: neighbourOf(settings.locales, locale) });
        }}
      />
      {flow.lost === null ? null : (
        <LossDialog message={flow.lost.message} items={flow.lost.items} busy={flow.busy} onConfirm={() => void flow.confirm()} onCancel={() => { flow.cancel(); change.current = null; }} />
      )}
    </section>
  );
}
