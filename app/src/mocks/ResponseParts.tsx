import { KeyValueTable, type KeyValueLabels, type KeyValueRow } from '../components/KeyValueTable';
import { labelOf, NORMAL } from './choices';
import { CONDITION_PARTS, CONDITION_TESTS, emptyCondition, emptyHeader, needsValue, type ConditionRow, type ThenDraft } from './responses';
import { Glyph } from '../ui/Glyph';

const headerLabels = (what: string): KeyValueLabels => ({
  table: what,
  enabled: 'On',
  key: 'Name',
  value: 'Value',
  description: 'Note',
  add: 'Add header',
  rowMenu: 'Header actions',
  delete: 'Remove',
  bulk: 'Bulk edit',
  bulkInput: `${what}, one per line as name: value`,
});

const PART_LABELS: Record<ConditionRow['part'], string> = { query: 'Query', header: 'Header', body: 'Body', param: 'Path' };
const TEST_LABELS: Record<ConditionRow['test'], string> = { equals: 'is', contains: 'contains', present: 'is there', missing: 'is missing', matches: 'matches a pattern' };

/** The conditions of a response, or of what comes after it, as a table. */
export function ConditionsTable({ rows, label, editable, onChange }: { rows: readonly ConditionRow[]; label: string; editable: boolean; onChange: (rows: ConditionRow[]) => void }) {
  const change = (row: ConditionRow, patch: Partial<ConditionRow>) => {
    onChange(rows.map((item) => (item.key === row.key ? { ...item, ...patch } : item)));
  };
  return (
    <>
      <table className="mocks-table mocks-conditions" aria-label={label}>
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">Name</th>
            <th scope="col">Test</th>
            <th scope="col">Value</th>
            {editable ? <th scope="col"><span className="signal-sr-only">Remove</span></th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const n = String(index + 1);
            return editable ? (
              <tr key={row.key}>
                <td>
                  <select aria-label={`${label} ${n} part`} value={row.part} onChange={(event) => { change(row, { part: event.target.value as ConditionRow['part'] }); }}>
                    {CONDITION_PARTS.map((part) => <option key={part} value={part}>{PART_LABELS[part]}</option>)}
                  </select>
                </td>
                <td>
                  <input aria-label={`${label} ${n} name`} value={row.name} placeholder={row.part === 'body' ? '$.user.id' : 'Name'} onChange={(event) => { change(row, { name: event.target.value }); }} />
                </td>
                <td>
                  <select aria-label={`${label} ${n} test`} value={row.test} onChange={(event) => { change(row, { test: event.target.value as ConditionRow['test'] }); }}>
                    {CONDITION_TESTS.map((test) => <option key={test} value={test}>{TEST_LABELS[test]}</option>)}
                  </select>
                </td>
                <td>
                  {needsValue(row.test) ? (
                    <input aria-label={`${label} ${n} value`} value={row.value} placeholder={row.test === 'matches' ? 'Pattern' : 'Value'} onChange={(event) => { change(row, { value: event.target.value }); }} />
                  ) : (
                    <span className="mocks-muted" aria-label={`${label} ${n} value, not needed`}>—</span>
                  )}
                </td>
                <td>
                  <button type="button" className="mocks-icon" aria-label={`Remove ${label.toLowerCase()} ${n}`} onClick={() => { onChange(rows.filter((item) => item.key !== row.key)); }}>
                    <Glyph name="close" />
                  </button>
                </td>
              </tr>
            ) : (
              <tr key={row.key}>
                <td>{PART_LABELS[row.part]}</td>
                <td className="k">{row.name}</td>
                <td>{TEST_LABELS[row.test]}</td>
                <td className="v">{needsValue(row.test) ? row.value : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {editable ? (
        <button type="button" className="mocks-add-row" onClick={() => { onChange([...rows, emptyCondition()]); }}>
          <Glyph name="plus" /> Add condition · all rows must match
        </button>
      ) : null}
    </>
  );
}

/** Response headers: the shared key-value table while editing, plain rows otherwise. */
export function HeadersTable({ rows, label, editable, onChange }: { rows: readonly KeyValueRow[]; label: string; editable: boolean; onChange: (rows: KeyValueRow[]) => void }) {
  if (editable) return <KeyValueTable compact rows={rows} onChange={(next) => { onChange([...next]); }} createRow={emptyHeader} labels={headerLabels(label)} />;
  return (
    <table className="mocks-table" aria-label={label}>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td className="mocks-muted">No headers of its own.</td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={row.id}>
              <td className="k">{row.key}</td>
              <td className="v">{row.value}</td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

const MODES = [
  { value: 'stay', label: 'Stay on this response' },
  { value: 'after', label: 'Go on after some requests in a row' },
  { value: 'when', label: 'Go on after a request that matches' },
] as const;

/** What the route sends after this response, in a few words. */
export function afterText(then: ThenDraft | null): string {
  if (then === null) return 'stays';
  const next = labelOf(then.scenario === '' ? NORMAL : then.scenario);
  return then.mode === 'when' ? `a match, then ${next}` : `${then.after.trim() === '1' ? '1 request' : `${then.after.trim()} requests`}, then ${next}`;
}

/** What the route sends after this response. `targets` are the names of the responses that can be next. */
export function AfterThis({ then, targets, editable, onChange }: Readonly<{ then: ThenDraft | null; targets: readonly string[]; editable: boolean; onChange: (then: ThenDraft | null) => void }>) {
  const names = then === null || then.scenario === '' || targets.includes(then.scenario) ? targets : [then.scenario, ...targets];
  return (
    <>
      <div className="mocks-then">
        <select
          aria-label="After this response"
          value={then?.mode ?? 'stay'}
          disabled={!editable}
          onChange={(event) => {
            const mode = event.target.value as (typeof MODES)[number]['value'];
            onChange(mode === 'stay' ? null : { ...(then ?? { scenario: '', after: '1', when: [] }), mode });
          }}
        >
          {MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
        </select>
        {then?.mode === 'after' ? (
          <label className="mocks-then-count">
            Requests
            <input className="mocks-number" aria-label="Requests before the next response" inputMode="numeric" value={then.after} readOnly={!editable} onChange={(event) => { onChange({ ...then, after: event.target.value }); }} />
          </label>
        ) : null}
        {then === null ? null : (
          <label className="mocks-then-count">
            Then send
            <select aria-label="Next response" value={then.scenario} disabled={!editable} onChange={(event) => { onChange({ ...then, scenario: event.target.value }); }}>
              <option value="">Normal</option>
              {names.map((name) => <option key={name} value={name}>{labelOf(name)}</option>)}
            </select>
          </label>
        )}
      </div>
      {then?.mode === 'when' ? <ConditionsTable rows={then.when} label="Last condition" editable={editable} onChange={(when) => { onChange({ ...then, when }); }} /> : null}
      {then === null ? null : <p className="mocks-muted">It starts again when you choose a response, when a test session starts, or when a route is saved.</p>}
    </>
  );
}
