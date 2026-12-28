import type { FieldDef } from '../api/types';
import { blankFixed, CRUD_ACTIONS, crudUses, follow } from '../lib/endpointForm';
import { kindOfField, type FixedValue } from '../lib/fixedValues';
import { Hint } from '../ui/bits';
import { Check, CheckField, Field, LimitFields, NamesField, SelectField, TextField, type FormPart } from './FormFields';
import { Glyph } from '../ui/Glyph';

/** Fields with a value: the filter of a route, or what every write gets. */
function FixedFields({ part, name, title, what, hint, fields }: { part: FormPart; name: 'where' | 'set'; title: string; what: string; hint: string; fields: readonly FieldDef[] }) {
  const rows = part.form[name];
  const put = (next: FixedValue[]) => { part.setForm((form) => ({ ...form, [name]: next })); };
  const patch = (index: number, change: Partial<FixedValue>) => { put(rows.map((row, at) => (at === index ? { ...row, ...change } : row))); };
  const error = part.problem(name);
  const called = `${what.charAt(0).toUpperCase()}${what.slice(1)}`;
  return (
    <fieldset className="mocks-set-fixed">
      <legend>{title}<Hint text={hint} /></legend>
      {rows.map((row, index) => {
        const field = fields.find((item) => item.name === row.field);
        const values = field?.type === 'boolean' ? ['true', 'false'] : field?.type === 'enum' ? (field.enumValues ?? []) : null;
        const label = `Value of ${row.field === '' ? `${what} ${String(index + 1)}` : row.field}`;
        return (
          <div className="mocks-set-row" key={index}>
            <select
              aria-label={`${called} ${String(index + 1)} field`}
              value={row.field}
              onChange={(event) => {
                const kind = kindOfField(fields.find((item) => item.name === event.target.value));
                patch(index, { field: event.target.value, kind, value: kind === 'boolean' ? 'true' : '' });
              }}
            >
              <option value="">Pick a field</option>
              {fields.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
              {row.field !== '' && field === undefined ? <option value={row.field}>{row.field} (missing)</option> : null}
            </select>
            <span className="mocks-muted">is</span>
            {row.empty ? (
              <span className="mocks-muted">empty</span>
            ) : values !== null ? (
              <select aria-label={label} value={row.value} onChange={(event) => { patch(index, { value: event.target.value }); }}>
                {values.includes(row.value) ? null : <option value={row.value}>{row.value === '' ? 'Pick a value' : row.value}</option>}
                {values.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            ) : (
              <input aria-label={label} value={row.value} onChange={(event) => { patch(index, { value: event.target.value }); }} />
            )}
            <Check label="empty" on={row.empty} onChange={(empty) => { patch(index, { empty }); }} />
            <button type="button" className="mocks-icon" aria-label={`Remove ${what} ${String(index + 1)}`} onClick={() => { put(rows.filter((_row, at) => at !== index)); }}><Glyph name="close" /></button>
          </div>
        );
      })}
      <button type="button" className="mocks-add-row" onClick={() => { put([...rows, blankFixed()]); }}><Glyph name="plus" /> Add {what}</button>
      {error === undefined ? null : <span className="error">{error}</span>}
    </fieldset>
  );
}

const MORE = ['hiddenFields', 'unknownFields', 'deleteMarkers', 'successStatus', 'media', 'limits.defaultLimit'];

/** What a table route does (T17.W3c, T17.N7). Only the settings that its action uses show. */
export function TableFields({ part }: { part: FormPart }) {
  const { form, setForm, collections, problem } = part;
  const uses = crudUses(form);
  const table = collections.find((item) => item.name === form.collection);
  const fields = table?.fields ?? [];
  const name = form.collection === '' ? 'records' : form.collection;
  const others = fields.filter((field) => field.name !== form.ownerField);
  const owners = fields.filter((field) => field.type === 'number' || field.type === 'relation').map((field) => field.name);
  const text = fields.filter((field) => field.type === 'string' || field.type === 'enum').map((field) => field.name);
  const listed = fields.filter((field) => field.type !== 'json' && field.type !== 'media').map((field) => field.name);
  const withSaved = (names: readonly string[], saved: string): (readonly [string, string])[] => [...names.map((item) => [item, item] as const), ...(saved === '' || names.includes(saved) ? [] : [[saved, `${saved} (missing)`] as const])];
  const single = form.single && uses.single;
  return (
    <>
      <div className="mocks-set-row">
        <Field label="Table" hint="A table holds records, such as products. Add one in Data." error={problem('collection')}>
          {(props) => (
            <select {...props} value={form.collection} onChange={(event) => { setForm((now) => follow(now, { collection: event.target.value, searchFields: [], ownerField: '', field: '', hiddenFields: [], where: [], set: [] })); }}>
              {collections.length === 0 ? <option value="">(none yet)</option> : null}
              {withSaved(collections.map((item) => item.name), form.collection).map(([value, words]) => <option key={value} value={value}>{words}</option>)}
            </select>
          )}
        </Field>
        <SelectField part={part} name="crudAction" label="What it does" follows options={CRUD_ACTIONS.map((action) => [action.value, action.label] as const)} />
      </div>
      {uses.field ? (
        <SelectField part={part} name="field" label="Field" follows hint="Each value of this field is listed once, sorted, without the empty ones." options={[['', 'Pick a field'], ...withSaved(listed, form.field)]} />
      ) : null}
      {uses.countName ? <TextField part={part} name="countName" label="Name of the number" placeholder="count" hint='The app gets { "count": 3 }. With the name unread it gets { "unread": 3 }.' /> : null}
      {uses.list ? (
        <>
          <SelectField
            part={part}
            name="listShape"
            label="Shape of the list"
            hint="With next, the app sends the value of next as ?before= to get the page after it. New and deleted rows never make a page skip or repeat a row. That list is always newest first."
            options={[['dummyjson', `{ ${name}: [...], total, skip, limit }`], ['paged', '{ items: [...], total, page, pageSize }'], ['cursor', `{ ${name}: [...], next }`]]}
          />
          {text.length === 0 && form.searchFields.length === 0 ? null : <NamesField part={part} name="searchFields" label="Search looks in" about="With none ticked, it looks in every text field." names={text} />}
        </>
      ) : null}
      {uses.single ? (
        <Check
          label="One row for each person"
          hint="For settings. The signed-in person always gets their own row, without its id. Until something is saved it has the default values of the table."
          on={form.single}
          onChange={(on) => { setForm((now) => follow(now, { single: on })); }}
        />
      ) : null}
      <Field label="Whose rows" hint="A number field that holds the id of the signed-in person. Each person then sees and changes only their own rows." error={problem('ownerField')}>
        {(props) => (
          <select {...props} value={form.ownerField} onChange={(event) => { const ownerField = event.target.value; setForm((now) => ({ ...now, ownerField, ...(ownerField === '' ? {} : { auth: 'bearer' as const }) })); }}>
            <option value="">Everyone gets every row</option>
            {withSaved(owners, form.ownerField).map(([value, words]) => <option key={value} value={value}>{words}</option>)}
          </select>
        )}
      </Field>
      {uses.where ? <FixedFields part={part} name="where" title="Only rows where" what="filter" fields={others.filter((field) => field.type !== 'json')} hint="The route never reads or changes another row." /> : null}
      {uses.set ? <FixedFields part={part} name="set" title="Always write" what="fixed value" fields={others.filter((field) => field.unique !== true)} hint="Every write gets these values, whatever the request sends. With one of them the request needs no body." /> : null}
      {uses.partial ? <CheckField part={part} name="partial" label="Change only the fields that the request sends" hint="Without it, a PUT empties every field that the request leaves out. PATCH and POST always change only what they get." /> : null}
      {uses.reply ? (
        <SelectField
          part={part}
          name="reply"
          label="What it sends back"
          options={form.crudAction === 'updateAll'
            ? [['', 'How many rows changed: { "updated": 3 }'], ['success', '{ "success": true }'], ...(form.reply === 'row' ? [['row', 'The row'] as const] : [])]
            : [['', 'The row'], ...(form.reply === 'row' ? [['row', 'The row (written in the file)'] as const] : []), ['success', '{ "success": true }']]}
        />
      ) : null}
      <details open={MORE.some((key) => problem(key) !== undefined) || undefined}>
        <summary>More for this table route</summary>
        <div className="mocks-set-more">
          {uses.rows ? (
            <>
              <NamesField part={part} name="hiddenFields" label="Leave these fields out of the response" about="Your app never sees a ticked field." names={fields.map((field) => field.name)} />
              <SelectField part={part} name="media" label="A file shows as" options={[['id', 'Its id'], ['url', 'Its address'], ['object', 'An object with its address, name, type and size']]} />
            </>
          ) : null}
          {uses.unknownFields ? <SelectField part={part} name="unknownFields" label="A field that the table does not have" options={[['reject', 'Refuse the request'], ['strip', 'Leave the field out and go on']]} /> : null}
          {uses.deleteMarkers ? <CheckField part={part} name="deleteMarkers" label="Add isDeleted and deletedOn to the response" /> : null}
          {uses.successStatus ? <TextField part={part} name="successStatus" label="Status of a success" number placeholder={form.crudAction === 'create' ? '201' : '200'} /> : null}
          {single ? null : <LimitFields part={part} />}
        </div>
      </details>
    </>
  );
}
