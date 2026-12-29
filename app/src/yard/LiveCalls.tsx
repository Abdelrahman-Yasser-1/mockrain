import { useState, useEffect } from 'react';
import type { RequestEntry } from '../api/types';
import type { useRequestLog } from '../hooks/useRequestLog';
import { entryKey } from '../lib/requests';
import { statusText, statusTone } from '../mocks/routes';
import './board.css';

export function moveRow(event: React.KeyboardEvent, selector: string) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>(selector)];
  const at = buttons.findIndex((button) => button === event.target);
  if (at < 0) return;
  event.preventDefault();
  buttons[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
}

function Chart({ entries }: { entries: readonly RequestEntry[] }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 5000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const bins = Array<number>(24).fill(0);
  for (const entry of entries) {
    const index = 23 - Math.max(0, Math.floor((now - Date.parse(entry.at)) / 5000));
    if (index >= 0) bins[index] = (bins[index] ?? 0) + 1;
  }
  const peak = Math.max(1, ...bins);
  const points = bins
    .map((count, index) => String(index * 10) + ',' + String(44 - (count * 40) / peak))
    .join(' ');
  const count = bins.slice(-12).reduce((a, b) => a + b, 0);
  return (
    <div className="sky-chart">
      {count} {count === 1 ? 'call' : 'calls'} in the last minute
      <svg aria-hidden="true" viewBox="0 0 230 46" preserveAspectRatio="none">
        <polygon points={'0,46 ' + points + ' 230,46'} fill="currentColor" opacity=".12" />
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  );
}

export function LiveCalls({
  log,
  inspect,
  traffic,
  chart = false,
}: {
  log: ReturnType<typeof useRequestLog>;
  inspect: (key: string) => void;
  traffic?: () => void;
  chart?: boolean;
}) {
  const [held, hold] = useState<readonly RequestEntry[] | null>(null);
  const entries = held ?? log.entries;
  const waiting = held ? log.entries.filter((e) => e.id > (held.at(-1)?.id ?? 0)).length : 0;
  return (
    <aside className="sky-calls">
      {chart && <Chart entries={log.entries} />}
      <div className="sky-line">
        {waiting ? (
          <button
            onClick={() => {
              hold(null);
            }}
          >
            {waiting} new
          </button>
        ) : (
          <h2>{log.connected ? 'Live calls' : 'Recent calls'}</h2>
        )}
        {traffic && <button onClick={traffic}>View all →</button>}
      </div>
      {log.error && <p role="alert">{log.error}</p>}
      <div
        className="sky-stream"
        onKeyDown={(e) => {
          moveRow(e, 'button');
        }}
        onPointerEnter={() => {
          if (log.entries.length) hold(log.entries);
        }}
        onPointerLeave={(e) => {
          if (!e.currentTarget.contains(document.activeElement)) hold(null);
        }}
        onFocus={() => {
          hold(entries);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover'))
            hold(null);
        }}
      >
        {!entries.length && <p>No calls yet</p>}
        {entries
          .slice()
          .reverse()
          .map((entry) => (
            <button
              aria-label={`${entry.method} ${entry.url}, ${String(entry.status)} ${entry.status === 0 ? 'Closed' : statusText(entry.status) || 'Response'}, ${entry.at}, ${String(entry.ms)} ms`}
              key={entryKey(entry)}
              onClick={() => {
                inspect(entryKey(entry));
              }}
              className={'sky-event ' + statusTone(entry.status)}
            >
              <span className="sky-line">
                <b className="sky-method" data-method={entry.method}>
                  {entry.method}
                </b>
                <code title={entry.url}>{entry.url}</code>
              </span>
              <span className="sky-line">
                <b className={'sky-code ' + statusTone(entry.status)}>{entry.status}</b>
                {entry.status === 0 ? 'Closed' : statusText(entry.status) || 'Response'}
                <time>
                  {new Date(entry.at).toLocaleTimeString(undefined, { hour12: false })} · {entry.ms}{' '}
                  ms
                </time>
              </span>
            </button>
          ))}
      </div>
    </aside>
  );
}
