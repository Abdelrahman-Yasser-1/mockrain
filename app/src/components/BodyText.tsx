import { CodeEditor } from './CodeEditor';

/** Above this many characters a body is neither coloured nor folded, and only its start is drawn, so the window stays quick. */
const LARGE = 1_000_000;
const START = 100_000;
const none = () => undefined;

export type BodyTextProps = Readonly<{
  label: string;
  text: string;
  language: 'json' | 'plaintext';
  /** Says how much of a large body is shown. It gets both lengths, in characters. */
  cut: (shown: string, all: string) => string;
}>;

/** The body of a request or a response, to read (T17.W3b). */
export function BodyText({ label, text, language, cut }: BodyTextProps) {
  if (language === 'json' && text.length <= LARGE) return <CodeEditor label={label} language="json" readOnly value={text} onChange={none} />;
  const shown = text.slice(0, START);
  return (
    <>
      {shown.length < text.length ? <p className="md-response-note">{cut(String(shown.length), String(text.length))}</p> : null}
      <pre className="md-body-text" role="region" aria-label={label} tabIndex={0}>{shown}</pre>
    </>
  );
}
