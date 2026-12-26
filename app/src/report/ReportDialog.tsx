import { useEffect, useState } from 'react';

import { errorMessage } from '../lib/errors';
import { ErrorNote } from '../ui/bits';
import { CopyButton } from '../ui/CopyButton';
import { Modal } from '../ui/Modal';
import { issueUrl, makeReport, urlLimit, type Problem, type Report } from './reportText';
import type { ReportSource } from './source';
import './report.css';

/** A problem before its log is read. `path` is the backend whose log belongs to it, when one is known. */
export type Finding = Omit<Problem, 'log'> & Readonly<{ path: string | null; /** The version that broke, when it is not this one. */ version?: string }>;

/**
 * Shows the exact text of a report before anything leaves this computer. The person changes it, copies it, or opens the
 * page of a new issue with it. `onClose` says whether that page was opened.
 */
export function ReportDialog({ finding, source, onClose }: Readonly<{ finding: Finding; source: ReportSource; onClose: (opened: boolean) => void }>) {
  const [report, setReport] = useState<(Report & { limit: number }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    let current = true;
    // Read once: a later answer would write over what the person typed.
    Promise.all([source.systemInfo(), source.engineLog(finding.path)]).then(
      ([system, log]) => {
        if (current) setReport({ ...makeReport({ ...finding, log }, { ...system, version: finding.version ?? system.version }), limit: urlLimit(system.system) });
      },
      (failure: unknown) => {
        if (current) setError(errorMessage(failure));
      },
    );
    return () => { current = false; };
  }, [finding, source]);

  const issue = report === null ? null : issueUrl(report.title, report.body, report.limit);
  const open = async () => {
    if (issue === null) return;
    setError(null);
    try {
      await source.openIssue(issue.url);
      setOpened(true);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <Modal title="Report this problem" wide onClose={() => { onClose(opened); }}>
      <p>
        This is all that the report holds. Passwords, tokens, headers, request bodies, your home folder and your user name are taken out. Read it, and change
        what you want: everyone can read an issue on GitHub.
      </p>
      {report === null ? (
        error === null ? <p role="status">Collecting the details…</p> : null
      ) : (
        <>
          <label className="report-field">
            Title
            <input value={report.title} onChange={(event) => { setReport({ ...report, title: event.target.value }); }} />
          </label>
          <label className="report-field">
            Report
            <textarea className="report-text" rows={16} spellCheck={false} value={report.body} onChange={(event) => { setReport({ ...report, body: event.target.value }); }} />
          </label>
        </>
      )}
      <ErrorNote error={error} />
      {issue?.cut === true ? (
        <p>The report is too long for the address of the page, so the page gets only the first part. Copy the report and paste it there to send all of it.</p>
      ) : null}
      {opened ? <p role="status">The page is open in your browser. Nothing is sent until you send it there.</p> : null}
      {report === null ? null : (
        <div className="row end">
          <CopyButton label="Copy the report" name="Copy the report" text={`${report.title}\n\n${report.body}`} />
          <button type="button" className="primary" onClick={() => { void open(); }}>
            Open a new issue
          </button>
        </div>
      )}
    </Modal>
  );
}
