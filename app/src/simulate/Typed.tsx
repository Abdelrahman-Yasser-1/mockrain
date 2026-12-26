import { useId, useState, type ReactNode } from 'react';

export type TypedField = Readonly<{ value: string; invalid: boolean; describedBy: string | undefined; onChange: (value: string) => void }>;

/**
 * Values that a person types, and that are saved when they press Enter or leave them (T17.W5). A value that the engine
 * would refuse is not sent: the reason shows, and the text stays. Escape goes back to what is saved. What is typed is
 * never replaced by an answer of the backend that comes in meanwhile.
 */
export function Typed<K extends string>({ saved, check, save, children }: Readonly<{
  saved: Readonly<Record<K, string>>;
  check: (values: Readonly<Record<K, string>>) => string | undefined;
  /** Resolves to whether it was saved. */
  save: (values: Readonly<Record<K, string>>) => Promise<boolean>;
  children: (field: (name: K) => TypedField) => ReactNode;
}>) {
  const id = useId();
  const [typed, setTyped] = useState<Readonly<Record<K, string>> | null>(null);
  const [tried, setTried] = useState(false);
  const values = typed ?? saved;
  const problem = check(values);
  const shown = tried && problem !== undefined;
  const forget = () => {
    setTyped(null);
    setTried(false);
  };
  const commit = () => {
    if (typed === null) return;
    if ((Object.keys(saved) as K[]).every((name) => typed[name].trim() === saved[name])) {
      forget();
      return;
    }
    setTried(true);
    if (problem !== undefined) return;
    const sent = typed;
    void save(sent).then((done) => {
      if (done) setTyped((now) => (now === sent ? null : now));
    });
  };
  return (
    <div
      className="simulate-typed"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) commit();
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        } else if (event.key === 'Escape' && typed !== null) {
          event.preventDefault();
          forget();
        }
      }}
    >
      {children((name) => ({
        value: values[name],
        invalid: shown,
        describedBy: shown ? id : undefined,
        onChange: (value) => {
          setTyped({ ...values, [name]: value });
        },
      }))}
      {shown ? <p id={id} role="alert" className="settings-problem">{problem}</p> : null}
    </div>
  );
}

/** A short number field, with its unit after it. */
export function Amount({ label, unit, field }: Readonly<{ label: string; unit: string; field: TypedField }>) {
  return (
    <label className="settings-inline">
      <input
        className="settings-number"
        inputMode="numeric"
        aria-label={label}
        aria-invalid={field.invalid}
        aria-describedby={field.describedBy}
        value={field.value}
        onChange={(event) => { field.onChange(event.target.value); }}
      />
      <span className="settings-unit">{unit}</span>
    </label>
  );
}
