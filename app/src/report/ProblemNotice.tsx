import { useEffect, useMemo, useState } from 'react';

import { BRAND } from '../brand';
import { useBackends } from '../hooks/lb';
import { ReportDialog, type Finding } from './ReportDialog';
import type { LastProblem, ReportSource } from './source';
import './report.css';

const NAME = BRAND.product.name;

/**
 * A small notice in the corner when the app ended badly last time, or when an engine stops by itself. It offers a
 * report and never sends one. The bar above a backend says how to start it again, so this does not.
 */
export function ProblemNotice({ source }: Readonly<{ source: ReportSource }>) {
  const backends = useBackends();
  const [last, setLast] = useState<LastProblem | null>(null);
  const [seen, setSeen] = useState<readonly string[]>([]);
  const [reporting, setReporting] = useState<Finding | null>(null);

  useEffect(() => {
    let current = true;
    source.lastProblem().then(
      (found) => { if (current) setLast(found); },
      // Without an answer there is nothing to show.
      () => undefined,
    );
    return () => { current = false; };
  }, [source]);

  const crashed = useMemo(() => (backends.data ?? []).filter((backend) => backend.crashed === true), [backends.data]);
  // A backend that runs again starts fresh: its next crash is a new problem.
  if (backends.data !== undefined && seen.some((path) => !crashed.some((backend) => backend.path === path))) {
    setSeen(seen.filter((path) => crashed.some((backend) => backend.path === path)));
  }
  const engine = crashed.find((backend) => !seen.includes(backend.path));

  let text: string;
  let finding: Finding;
  let dismiss: () => void;
  if (last !== null) {
    text = last.crashed ? `${NAME} crashed the last time it ran.` : `${NAME} did not close normally the last time. It can have crashed, or something stopped it.`;
    finding = { kind: last.crashed ? 'app' : 'closed', message: last.message, stack: last.stack, version: last.version, path: null };
    dismiss = () => {
      setLast(null);
      // It is shown once more after the next start when this fails, and that is all.
      source.forgetProblem().catch(() => undefined);
    };
  } else if (engine !== undefined) {
    text = `The engine of ${engine.name} stopped by itself.`;
    finding = { kind: 'engine', message: engine.error ?? '', stack: engine.logTail.join('\n'), path: engine.path };
    dismiss = () => { setSeen((paths) => [...paths, engine.path]); };
  } else {
    return null;
  }

  return (
    <>
      <section className="report-notice" aria-label="Problem">
        <p role="status">{text}</p>
        <div className="row end">
          <button type="button" className="ghost" onClick={dismiss}>
            Dismiss
          </button>
          <button type="button" onClick={() => { setReporting(finding); }}>
            Report this problem
          </button>
        </div>
      </section>
      {reporting === null ? null : (
        <ReportDialog
          finding={reporting}
          source={source}
          onClose={(opened) => {
            setReporting(null);
            if (opened) dismiss();
          }}
        />
      )}
    </>
  );
}
