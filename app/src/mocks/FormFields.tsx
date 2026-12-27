import { useId, type Dispatch, type ReactNode, type SetStateAction } from 'react';

import type { CollectionDef } from '../api/types';
import { follow, type EndpointForm } from '../lib/endpointForm';
import { ROUTE_LIMITS } from '../lib/routeLimits';
import { Hint } from '../ui/bits';
import { Checkbox } from '../ui/controls';
import { ResponseEditor } from '../ui/ResponseEditor';

type Of<T> = { [K in keyof EndpointForm]: EndpointForm[K] extends T ? (T extends EndpointForm[K] ? K : never) : never }[keyof EndpointForm];
/** What every part of the form of a route gets. */
export interface FormPart {
  form: EndpointForm;
  setForm: Dispatch<SetStateAction<EndpointForm>>;
  /** The problem to show beside a field, once the form was submitted. */
  problem: (field: string) => string | undefined;
  collections: readonly CollectionDef[];
}

const change = <K extends keyof EndpointForm>({ setForm }: FormPart, key: K, value: EndpointForm[K]) => { setForm((form) => ({ ...form, [key]: value })); };

/** A field with its name, its help and its problem. The help is beside the label, so it is not read as a part of the name. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | undefined; children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className="mocks-set">
      <span className="mocks-set-label"><label htmlFor={id}>{label}</label>{hint === undefined ? null : <Hint text={hint} />}</span>
      {children({ id, 'aria-invalid': error !== undefined, ...(error === undefined ? {} : { 'aria-describedby': `${id}-error` }) })}
      {error === undefined ? null : <span className="error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

export function TextField({ part, name, label, hint, placeholder, lines, number = false, list }: { part: FormPart; name: Of<string>; label: string; hint?: string; placeholder?: string; lines?: number; number?: boolean; list?: readonly string[] }) {
  const options = useId();
  const [value, onChange] = [part.form[name], (event: { target: { value: string } }) => { change(part, name, event.target.value); }];
  return (
    <Field label={label} {...(hint === undefined ? {} : { hint })} error={part.problem(name)}>
      {(props) =>
        lines !== undefined ? (
          <textarea {...props} rows={lines} value={value} placeholder={placeholder} spellCheck={false} onChange={onChange} />
        ) : (
          <>
            <input {...props} {...(number ? { inputMode: 'numeric', className: 'short' } : {})} {...(list === undefined ? {} : { list: options })} value={value} placeholder={placeholder} onChange={onChange} />
            {list === undefined ? null : <datalist id={options}>{list.map((item) => <option key={item} value={item} />)}</datalist>}
          </>
        )
      }
    </Field>
  );
}

/** A choice. With `follows`, the method and the path change with it, unless a person wrote them. */
export function SelectField<K extends keyof EndpointForm>({ part, name, label, hint, options, follows = false }: { part: FormPart; name: K; label: string; hint?: string; options: readonly (readonly [value: EndpointForm[K] & string, words: string])[]; follows?: boolean }) {
  return (
    <Field label={label} {...(hint === undefined ? {} : { hint })} error={part.problem(name)}>
      {(props) => (
        <select
          {...props}
          value={part.form[name] as string}
          onChange={(event) => {
            const value = event.target.value as EndpointForm[K];
            if (follows) part.setForm((form) => follow(form, { [name]: value }));
            else change(part, name, value);
          }}
        >
          {options.map(([value, words]) => <option key={value} value={value}>{words}</option>)}
        </select>
      )}
    </Field>
  );
}

export function Check({ label, hint, on, disabled = false, onChange }: { label: string; hint?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="mocks-set-check">
      <Checkbox id={id} checked={on} disabled={disabled} onChange={(event) => { onChange(event.target.checked); }} />
      <label htmlFor={id}>{label}</label>
      {hint === undefined ? null : <Hint text={hint} />}
    </div>
  );
}
export const CheckField = ({ part, name, label, hint }: { part: FormPart; name: Of<boolean>; label: string; hint?: string }) => (
  <Check label={label} {...(hint === undefined ? {} : { hint })} on={part.form[name]} onChange={(on) => { change(part, name, on); }} />
);

/** Any number of names from a list. A name that is saved and no longer there stays ticked, so it is not lost. */
export function NamesField({ part, name, label, about, names }: { part: FormPart; name: Of<string[]>; label: string; about: string; names: readonly string[] }) {
  const picked = part.form[name];
  return (
    <fieldset className="mocks-set-names">
      <legend>{label}</legend>
      {[...new Set([...names, ...picked])].map((item) => (
        <Check key={item} label={names.includes(item) ? item : `${item} (missing)`} on={picked.includes(item)} onChange={(on) => { change(part, name, on ? [...picked, item] : picked.filter((other) => other !== item)); }} />
      ))}
      <span className="mocks-muted">{about}</span>
    </fieldset>
  );
}

/** A part of a route that is JSON, with what it means. */
export function JsonField({ part, name, label, hint, height = 140 }: { part: FormPart; name: Of<string>; label: string; hint: string; height?: number }) {
  const error = part.problem(name);
  return (
    <div className="mocks-set">
      <span className="mocks-set-label">{label}<Hint text={hint} /></span>
      <ResponseEditor label={label} value={part.form[name]} onChange={(value) => { change(part, name, value); }} invalid={error !== undefined} height={height} />
      {error === undefined ? null : <span className="error">{error}</span>}
    </div>
  );
}

/** The number settings of a kind (`routeLimits.ts`). An empty one is what the engine uses by itself. */
export function LimitFields({ part }: { part: FormPart }) {
  const { form, setForm, problem } = part;
  const limits = (ROUTE_LIMITS[form.type] ?? []).filter(({ key }) => key !== 'defaultLimit' || form.crudAction === 'list');
  return (
    <div className="mocks-set-row">
      {limits.map(({ key, label, help, usual }) => (
        <Field key={key} label={label} hint={help} error={problem(`limits.${key}`)}>
          {(props) => <input {...props} className="short" inputMode="numeric" placeholder={String(usual)} value={form.limits[key] ?? ''} onChange={(event) => { setForm((now) => ({ ...now, limits: { ...now.limits, [key]: event.target.value } })); }} />}
        </Field>
      ))}
    </div>
  );
}
