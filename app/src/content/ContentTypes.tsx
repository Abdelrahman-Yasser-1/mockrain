import { useInitialPath, usePagePath } from '../yard/browserHistory';
import { useContext, useMemo, useState } from 'react';

import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import { atLeast } from '../api/team';
import type { ContentConfig, ContentTypeDef, EntryPage } from '../api/types';
import { CallTable, type CallColumn } from '../calls/CallTable';
import { EmptyState } from '../components';
import { GuideContext } from '../guide/context';
import { useAdminQuery, useRefresh } from '../hooks/lb';
import { useRole, Write } from '../hooks/team';
import { useLossFlow } from '../hooks/useLossFlow';
import { labelOf, whenText } from '../lib/content';
import { ContentTypeDialog } from '../tabs/ContentTypeDialog';
import { ErrorNote } from '../ui/bits';
import { ConfirmDialog as LossConfirm } from '../ui/ConfirmDialog';
import { LossDialog } from '../ui/LossDialog';
import { Skeleton } from '../ui/Skeleton';
import { entriesCount, fieldTypeText, nextScheduled, servedAt } from './entries';
import { PageHead } from './PageHead';
import { neighbourOf, rescueFocus } from './rows';

const keyOf = (type: ContentTypeDef): string => type.name;

/** An opened type: its fields, and how its entries are published. */
function TypeDetail({ backend, type, config, canWrite, onEdit, onDelete }: Readonly<{ backend: string; type: ContentTypeDef; config: ContentConfig; canWrite: boolean; onEdit: () => void; onDelete: () => void }>) {
  const scheduled = useAdminQuery<EntryPage>(backend, `/content/entries?type=${encodeURIComponent(type.name)}&status=scheduled&limit=200`);
  const next = nextScheduled(scheduled.data?.items ?? []);
  return (
    <div className="content-opened">
      {type.fields.length === 0 ? (
        <p className="call-quiet">{`${labelOf(type)} has no fields yet.${canWrite ? ' Choose Edit type to add the first one.' : ''}`}</p>
      ) : (
        <div className="content-fields" data-scroll-x>
          <table className="users-table" aria-label={`Fields of ${labelOf(type)}`}>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Type</th>
                <th scope="col">Translated</th>
                <th scope="col">Required</th>
              </tr>
            </thead>
            <tbody>
              {type.fields.map((field) => (
                <tr key={field.name}>
                  <td className="k">{field.name}{field.label !== undefined && field.label !== '' && field.label !== field.name ? <span className="muted">{` · ${field.label}`}</span> : null}</td>
                  <td>{fieldTypeText(field)}</td>
                  <td>{type.localized === true ? 'Yes' : 'No'}</td>
                  <td>{field.required === true ? 'Yes, to publish' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="call-quiet">
        {type.localized === true
          ? `Every field is written once per language. A language left empty shows the text in ${config.defaultLocale}.`
          : `${labelOf(type)} is not translated: its entries are written in ${config.defaultLocale} only.${canWrite ? ' Edit type turns translation on.' : ''}`}
      </p>
      <dl className="content-facts">
        <dt>Drafts and publish</dt>
        <dd>{`A new entry is a draft. Publish puts it in the public API at ${config.mount}; Unpublish takes it out again.`}</dd>
        <dt>Scheduled publishing</dt>
        <dd>{scheduled.data === undefined ? 'Reading the schedule…' : next === null ? 'Nothing is scheduled.' : `Next: ${whenText(next.publishAt)}, ${next.title ?? next.slug ?? `entry ${String(next.id)}`}`}</dd>
        <dt>Versions</dt>
        <dd>{`The last ${String(config.versionsKept)} versions of each entry are kept, and any of them can be put back.`}</dd>
      </dl>
      <Write>
        <div className="call-actions">
          <button type="button" className="primary" onClick={onEdit}>Edit type</button>
          <button type="button" className="ghost bad" onClick={onDelete}>Delete type</button>
        </div>
      </Write>
    </div>
  );
}

/** D7: the content types of a backend. A row opens in place with the fields of the type and how it is published. */
export function ContentTypes({ backend }: Readonly<{ backend: string }>) {
  const api = useApi();
  const refresh = useRefresh(backend);
  const showGuide = useContext(GuideContext);
  const canWrite = atLeast(useRole(), 'editor');
  const config = useAdminQuery<ContentConfig>(backend, '/content/config');
  const types = useAdminQuery<ContentTypeDef[]>(backend, '/content/types');
  const [parent, detail] = useInitialPath();
  const [open, setOpen] = useState<string | null>(parent === 'types' && detail ? detail : null);
  usePagePath(true, 'types', open ?? '');
  const [goTo, setGoTo] = useState<string | null>(null);
  const [dialog, setDialog] = useState<ContentTypeDef | 'new' | null>(null);
  const [dropping, setDropping] = useState<ContentTypeDef | null>(null);
  const list = types.data ?? [];
  const settings = config.data;

  const drop = useLossFlow(
    (confirm) => adminSend(api, backend, 'DELETE', `/content/types/${encodeURIComponent(dropping?.name ?? '')}${confirm ? '?confirm=true' : ''}`),
    () => {
      const next = dropping === null ? null : neighbourOf(list.map(keyOf), dropping.name);
      setDropping(null);
      setOpen(null);
      void refresh().then(() => {
        if (next === null) rescueFocus('types-title');
        else setGoTo(next);
      });
    },
  );
  const columns = useMemo<readonly CallColumn<ContentTypeDef>[]>(
    () => settings === undefined ? [] : [
      { id: 'name', label: 'Name', main: true, cell: labelOf },
      { id: 'entries', label: 'Entries', cell: (type) => String(type.entries ?? 0) },
      { id: 'translated', label: 'Translated', cell: (type) => (type.localized === true ? 'Yes' : `${settings.defaultLocale} only`) },
      { id: 'address', label: 'Address', cell: (type) => servedAt(settings, type) },
    ],
    [settings],
  );

  return (
    <section className="content-table content-page" aria-labelledby="types-title">
      <PageHead id="types-title" title="Content types" count={types.data === undefined ? undefined : `${String(list.length)} ${list.length === 1 ? 'type' : 'types'}`} line="A content type says which fields its entries have.">
        <Write><button type="button" className="primary" onClick={() => { setDialog('new'); }}>New content type</button></Write>
      </PageHead>
      <ErrorNote error={types.error ?? config.error} />
      <div className="content-rows">
        {types.data === undefined || settings === undefined ? (
          types.isError || config.isError ? null : <Skeleton label="Reading the content types" variant="list" />
        ) : list.length === 0 ? (
          <EmptyState
            title="No content types yet"
            text="A content type is a kind of page or message you write, such as an announcement or an FAQ."
            secondaryAction={{ label: 'Learn more', onClick: () => { showGuide('content'); } }}
          />
        ) : (
          <CallTable
            label="Content types"
            className="calls-types"
            rows={list}
            keyOf={keyOf}
            columns={columns}
            open={open}
            onOpen={(key) => { setGoTo(null); setOpen(key); }}
            detailLabel={`Type ${labelOf(list.find((item) => item.name === open) ?? { name: open ?? '', fields: [] })}`}
            detail={(type) => <TypeDetail backend={backend} type={type} config={settings} canWrite={canWrite} onEdit={() => { setDialog(type); }} onDelete={() => { setDropping(type); }} />}
            goTo={goTo}
          />
        )}
      </div>
      {dialog === null ? null : (
        <ContentTypeDialog
          backend={backend}
          {...(dialog === 'new' ? {} : { type: dialog })}
          onClose={() => { setDialog(null); }}
          onSaved={(name) => {
            if (dialog === 'new') { setOpen(name); setGoTo(name); }
            setDialog(null);
            void refresh();
          }}
        />
      )}
      {dropping !== null && drop.lost === null ? (
        <LossConfirm title={`Delete the content type ${labelOf(dropping)}?`} confirmLabel="Delete type" busy={drop.busy} onCancel={() => { setDropping(null); }} onConfirm={() => { void drop.start(); }}>
          <p>
            The type <strong>{labelOf(dropping)}</strong>, its fields and its {entriesCount(dropping)} are deleted. Anything published disappears from the public API.
          </p>
          <ErrorNote error={drop.error} />
        </LossConfirm>
      ) : null}
      {drop.lost === null ? null : <LossDialog message={drop.lost.message} items={drop.lost.items} busy={drop.busy} onConfirm={() => void drop.confirm()} onCancel={() => { drop.cancel(); setDropping(null); }} />}
    </section>
  );
}
