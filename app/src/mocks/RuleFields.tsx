import type { ReactNode } from 'react';

import { Switch } from '../ui/controls';
import type { FieldRow } from './request';
import { addField, type FieldEdit, type FieldType, type Shape } from './requestShape';
import { schemaType } from './request';
import { Glyph } from '../ui/Glyph';

/** A Required switch. Without `onChange` it only shows the value. */
export function RouteSwitch({ on, label, onChange, locked = false }: { on: boolean; label: string; onChange?: (on: boolean) => void; locked?: boolean }) {
  return <Switch checked={on} label={label} disabled={onChange === undefined || locked} onChange={(next) => { onChange?.(next); }} />;
}

/** What the last request got wrong in one field, by its name. */
export type Wrong = ReadonlyMap<string, string>;
const Said = ({ wrong, name }: { wrong: Wrong | undefined; name: string }): ReactNode => {
  const said = wrong?.get(name);
  return said === undefined ? null : <span className="mocks-wrong">{said}</span>;
};

/** The fields a route takes, to read: path params, query params or body fields. */
export function FieldTable({ rows, label, nameTitle, wrong, showExample = false, locked = false }: { rows: FieldRow[]; label: string; nameTitle: string; wrong?: Wrong; showExample?: boolean; locked?: boolean }) {
  return (
    <table className="mocks-table" aria-label={label}>
      <thead>
        <tr>
          <th scope="col">{nameTitle}</th>
          <th scope="col">{showExample ? 'Example' : 'Type'}</th>
          <th scope="col">Required</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <td className="k">{row.name}<Said wrong={wrong} name={row.name} /></td>
            <td className="v">{showExample ? (row.example ?? row.type) : row.type}</td>
            <td>
              <RouteSwitch on={row.required} label={`${row.name} required`} locked={locked} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const TYPE_WORDS: readonly (readonly [Exclude<FieldType, 'other'>, string])[] = [
  ['string', 'text'], ['integer', 'whole number'], ['number', 'number'], ['boolean', 'true or false'], ['array', 'list'], ['object', 'object'], ['any', 'anything'],
];

/** The same fields to edit. `fixed` are the params of the path, whose names come from the path itself. */
export function FieldEditor({ shape, label, what, wrong, fixed = false, onChange }: { shape: Shape; label: string; what: string; wrong?: Wrong; fixed?: boolean; onChange: (shape: Shape) => void }) {
  const set = (row: FieldEdit, patch: Partial<FieldEdit>) => { onChange({ ...shape, rows: shape.rows.map((item) => (item.key === row.key ? { ...item, ...patch } : item)) }); };
  const title = `${what.charAt(0).toUpperCase()}${what.slice(1)}`;
  return (
    <>
      {shape.rows.length === 0 ? null : (
        <table className="mocks-table mocks-fields-edit" aria-label={label}>
          <thead>
            <tr>
              {['Name', 'Type', 'Example', 'Required'].map((name) => <th scope="col" key={name}>{name}</th>)}
              {fixed ? null : <th scope="col"><span className="signal-sr-only">Remove</span></th>}
            </tr>
          </thead>
          <tbody>
            {shape.rows.map((row, index) => {
              const [number, name] = [String(index + 1), row.name.trim()];
              const called = name === '' ? `${what} ${number}` : name;
              return (
                <tr key={row.key}>
                  <td className="k">
                    {fixed ? row.name : <input aria-label={`${title} ${number} name`} value={row.name} placeholder="Name" onChange={(event) => { set(row, { name: event.target.value }); }} />}
                    <Said wrong={wrong} name={name} />
                  </td>
                  <td>
                    <select aria-label={`${called} type`} value={row.type} onChange={(event) => { set(row, { type: event.target.value as FieldType }); }}>
                      {row.type === 'other' ? <option value="other">{schemaType(row.schema)}</option> : null}
                      {TYPE_WORDS.map(([type, words]) => <option key={type} value={type}>{words}</option>)}
                    </select>
                  </td>
                  <td><input aria-label={`${title} ${number} example`} value={row.example} placeholder="Example" onChange={(event) => { set(row, { example: event.target.value }); }} /></td>
                  <td><RouteSwitch on={fixed || row.required} label={`${called} required`} {...(fixed ? {} : { onChange: (required: boolean) => { set(row, { required }); } })} /></td>
                  {fixed ? null : (
                    <td>
                      <button type="button" className="mocks-icon" aria-label={`Remove ${called}`} onClick={() => { onChange({ ...shape, rows: shape.rows.filter((item) => item.key !== row.key) }); }}><Glyph name="close" /></button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {fixed ? null : <button type="button" className="mocks-add-row" onClick={() => { onChange(addField(shape)); }}><Glyph name="plus" /> Add {what}</button>}
    </>
  );
}
