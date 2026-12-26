import { Component, useState, type ErrorInfo, type ReactNode } from 'react';

import { ReportDialog, type Finding } from './ReportDialog';
import type { ReportSource } from './source';
import './report.css';

type Props = Readonly<{ source: ReportSource; children: ReactNode }>;
type State = Readonly<{ finding: Finding | null }>;

/**
 * Catches an error that React cannot go on from, so the person sees what happened and not an empty window. It stands
 * around everything else and needs no provider. React has no hook for this, so it is a class.
 */
export class CrashGuard extends Component<Props, State> {
  override state: State = { finding: null };

  static getDerivedStateFromError(error: unknown): State {
    const known = error instanceof Error;
    return { finding: { kind: 'window', message: known ? `${error.name}: ${error.message}` : String(error), stack: known ? (error.stack ?? '') : '', path: null } };
  }

  override componentDidCatch(_error: unknown, info: ErrorInfo) {
    const parts = info.componentStack ?? '';
    this.setState(({ finding }) => ({ finding: finding === null ? null : { ...finding, stack: `${finding.stack}\n\nIn the window:${parts}` } }));
  }

  override render() {
    const { finding } = this.state;
    return finding === null ? this.props.children : <CrashPage finding={finding} source={this.props.source} />;
  }
}

function CrashPage({ finding, source }: Readonly<{ finding: Finding; source: ReportSource }>) {
  const [reporting, setReporting] = useState(false);
  return (
    <main className="report-crash">
      <h1>The window stopped working</h1>
      <p role="alert">An error in the app closed this page. Your backends keep running, and what you saved is safe. Something you typed and did not save can be lost.</p>
      <div className="row">
        <button type="button" className="primary" onClick={() => { window.location.reload(); }}>
          Load the window again
        </button>
        <button type="button" onClick={() => { setReporting(true); }}>
          Report this problem
        </button>
      </div>
      {reporting ? <ReportDialog finding={finding} source={source} onClose={() => { setReporting(false); }} /> : null}
    </main>
  );
}
