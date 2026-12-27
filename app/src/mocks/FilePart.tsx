import { useState, type ReactNode } from 'react';

import type { FileFormat } from '../api/types';
import { errorMessage } from '../lib/errors';
import { FileCard } from './FileCard';
import { Check, Field } from './FormFields';
import { DOCUMENT_FORMATS, draftField, fileOf, fileProblems, hasField, IMAGE_FORMATS, isImageFormat, withFormat, type FileDraft, type FileField } from './responseFile';
import { useFilePreview, type PreviewCall } from './useFilePreview';

const STYLES = [
  { value: '', label: 'Chosen for you' },
  { value: 'plain', label: 'One colour' },
  { value: 'gradient', label: 'Two colours' },
  { value: 'pattern', label: 'Pattern' },
  { value: 'initials', label: 'Initials of a name' },
];
const PAPERS = [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }];
/** What stands under More options. */
const MORE: readonly FileField[] = ['style', 'color', 'color2', 'textColor', 'title', 'paper', 'sideways', 'empty', 'bytes', 'name', 'random', 'download'];
const isSet = (draft: FileDraft, field: FileField): boolean => hasField(draft.format, field) && draft[field] !== '' && draft[field] !== null && draft[field] !== false;

type TextName = { [K in FileField]: FileDraft[K] extends string ? (string extends FileDraft[K] ? K : never) : never }[FileField];

export interface FilePartProps {
  file: FileDraft;
  /** Null for a file that is only shown, such as the one of Normal. */
  onChange: ((patch: Partial<FileDraft>) => void) | null;
  canWrite: boolean;
  call: PreviewCall;
  title: string;
  actions?: ReactNode;
}

/** The image or the document that a response sends (T17.X2): a few choices, the rest under More options, and what comes out of it. */
export function FilePart({ file, onChange, canWrite, call, title, actions }: FilePartProps) {
  const found = fileProblems(file);
  const wrong = Object.keys(found).length > 0;
  const preview = useFilePreview(call, wrong ? null : fileOf(file));
  // What only the backend can tell, such as a letter that a format does not have.
  const told = Object.fromEntries(preview.problems.flatMap(({ field, message }) => (draftField(field) === null ? [] : [[draftField(field), message]]))) as Partial<Record<FileField, string>>;
  const loose = preview.problems.filter(({ field }) => draftField(field) === null).map(({ message }) => message);
  const problems = { ...told, ...found };
  const [open, setOpen] = useState(() => MORE.some((field) => isSet(file, field)));
  const image = isImageFormat(file.format);
  const initials = image && file.style === 'initials';
  const table = file.format === 'csv';
  const readOnly = !canWrite || onChange === null;
  const set = (patch: Partial<FileDraft>) => { onChange?.(patch); };

  const text = (name: TextName, label: string, more: { hint?: string; placeholder?: string; short?: boolean } = {}) => (
    <Field label={label} {...(more.hint === undefined ? {} : { hint: more.hint })} error={problems[name]}>
      {(props) => <input {...props} className={more.short === true ? 'short' : undefined} value={file[name]} placeholder={more.placeholder} readOnly={readOnly} spellCheck={false} onChange={(event) => { set({ [name]: event.target.value }); }} />}
    </Field>
  );
  const select = (name: 'format' | 'style' | 'paper', label: string, value: string, options: readonly Readonly<{ value: string; label: string }>[]) => (
    <Field label={label} error={problems[name]}>
      {(props) => (
        <select {...props} value={value} disabled={readOnly} onChange={(event) => { set(name === 'format' ? withFormat(file, event.target.value as FileFormat) : { [name]: event.target.value }); }}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )}
    </Field>
  );
  const check = (label: string, on: boolean, patch: (on: boolean) => Partial<FileDraft>, hint?: string) => <Check label={label} {...(hint === undefined ? {} : { hint })} on={on} disabled={readOnly} onChange={(next) => { set(patch(next)); }} />;

  return (
    <>
      <div className="json-tools" role="toolbar" aria-label="File tools">
        <span className="json-title">{title}</span>
        {actions}
      </div>
      <div className="mocks-file">
        {onChange === null ? null : (
          <div className="mocks-file-fields">
            <div className="mocks-set-row">
              {select('format', 'Format', file.format, image ? IMAGE_FORMATS : DOCUMENT_FORMATS)}
              {image ? text('width', 'Width', { placeholder: initials ? '256' : '800', short: true }) : null}
              {image ? text('height', 'Height', { placeholder: initials ? '256' : '600', short: true }) : null}
              {hasField(file.format, 'pages') ? text('pages', 'Pages', { placeholder: file.text === '' ? '1' : 'As needed', short: true }) : null}
              {table ? text('rows', 'Rows', { placeholder: file.text.trim().includes('\n') ? 'Only yours' : '100', short: true }) : null}
            </div>
            <Field
              label={initials ? 'Name of the person' : table ? 'Columns and rows' : 'Words'}
              {...(table ? { hint: 'The first line has the names of the columns, with commas between them. Your own rows can follow, one on each line. Made-up rows fill the rest.' } : {})}
              error={problems.text}
            >
              {(props) => (
                <textarea
                  {...props}
                  rows={image ? 2 : 4}
                  value={file.text}
                  readOnly={readOnly}
                  spellCheck={false}
                  placeholder={initials ? 'A made-up name' : table ? 'id,name,email,city,amount,date' : file.empty ? 'No words' : image ? 'Its size' : 'Made-up text'}
                  onChange={(event) => { set({ text: event.target.value, ...(event.target.value === '' ? {} : { empty: false }) }); }}
                />
              )}
            </Field>
            <details className="mocks-schema" open={open || MORE.some((field) => problems[field] !== undefined)} onToggle={(event) => { setOpen(event.currentTarget.open); }}>
              <summary>More options</summary>
              <div className="mocks-set-more">
                {image ? (
                  <div className="mocks-set-row">
                    {select('style', 'Look', file.style, STYLES)}
                    {text('color', 'Colour', { placeholder: '#336699', short: true })}
                    {text('color2', 'Second colour', { placeholder: '#88aacc', short: true })}
                    {text('textColor', 'Colour of the words', { placeholder: '#ffffff', short: true })}
                  </div>
                ) : null}
                {hasField(file.format, 'title') ? (
                  <div className="mocks-set-row">
                    {text('title', 'Title')}
                    {hasField(file.format, 'paper') ? select('paper', 'Paper', file.paper === '' ? 'a4' : file.paper, PAPERS) : null}
                  </div>
                ) : null}
                <div className="mocks-set-row">
                  {text('name', 'File name', { placeholder: image ? 'image' : 'document' })}
                  {text('bytes', 'Exact size in bytes', { hint: 'The file is filled up to this length and still opens. Use it to test a download or a size limit.', placeholder: 'As small as it is' })}
                </div>
                {hasField(file.format, 'sideways') ? check('Wider than high', file.sideways === true, (on) => ({ sideways: on ? true : null })) : null}
                {initials || table || file.text !== '' ? null : check(image ? 'No words on it' : 'Leave the pages empty', file.empty, (empty) => ({ empty }))}
                {check('A new one for each request', file.random === 'each-request', (on) => ({ random: on ? 'each-request' : '' }), 'Without this, the same address always gives the same file.')}
                {image && file.format !== 'svg' ? check('Save it as a file, do not show it', file.download === true, (on) => ({ download: on ? true : null }), 'For a browser. An app decides by itself.') : null}
              </div>
            </details>
          </div>
        )}
        <div className="mocks-file-preview" role="group" aria-label="Preview" aria-busy={preview.busy}>
          {wrong ? (
            <p className="mocks-muted">Correct the marked field to see the file.</p>
          ) : preview.error !== null ? (
            <p className="mocks-muted">No preview: {errorMessage(preview.error)}</p>
          ) : preview.problems.length > 0 ? (
            <p className={loose.length > 0 ? 'mocks-error' : 'mocks-muted'}>{loose.length > 0 ? loose.join(' ') : 'Correct the marked field to see the file.'}</p>
          ) : preview.file === undefined ? (
            <p className="mocks-muted">No preview yet.</p>
          ) : (
            <FileCard file={preview.file} alt={`Preview of ${preview.file.name}`} />
          )}
        </div>
      </div>
    </>
  );
}
