import './key-value.css';

export type NamedValue = Readonly<{ name: string; value: string; note: string }>;
export type NamedValuesProps = Readonly<{
  label: string;
  rows: readonly NamedValue[];
  /** Shown in a field that has no value yet. */
  missing: string;
  onChange: (name: string, value: string) => void;
}>;

/** A value for each of some names that are given, such as the parts of a path (T17.W3b). */
export function NamedValues({ label, rows, missing, onChange }: NamedValuesProps) {
  return (
    <div className="md-key-value">
      <table aria-label={label}>
        <thead>
          <tr>{['Name', 'Value', 'Note'].map((title) => <th scope="col" key={title}>{title}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(({ name, value, note }) => (
            <tr key={name}>
              <th scope="row" className="md-key-value-name">{name}</th>
              <td><input aria-label={name} value={value} placeholder={value === '' ? missing : undefined} spellCheck={false} onChange={(event) => { onChange(name, event.target.value); }} /></td>
              <td>{note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
