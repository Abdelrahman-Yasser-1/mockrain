import { formatBytes } from '../lib/format';
import { iconLabel } from '../lib/media';
import { typeName } from './responseFile';

export type FileFacts = Readonly<{ name: string | null; contentType: string | null; size: number; width?: number; height?: number; pages?: number; rows?: number; base64?: string }>;

const counted = (count: number | undefined, one: string, many: string): string[] => (count === undefined ? [] : [`${count.toLocaleString('en-US')} ${count === 1 ? one : many}`]);

/**
 * A file: a picture as a picture, and a document as its name, type, length and size. The picture is always an `<img>`,
 * where an SVG runs no script and loads nothing, so its markup never becomes a part of the page.
 */
export function FileCard({ file, alt }: Readonly<{ file: FileFacts; alt: string }>) {
  const { name, contentType, size, width, height, base64 } = file;
  const type = typeName(contentType);
  const image = /^image\//i.test(contentType ?? '');
  const facts = [type, ...(width === undefined || height === undefined ? [] : [`${String(width)}\u00a0×\u00a0${String(height)}`]), ...counted(file.pages, 'page', 'pages'), ...counted(file.rows, 'row', 'rows')];
  return (
    <div className="mocks-file-card">
      {base64 === undefined ? <span className="mocks-file-icon" aria-hidden="true">{iconLabel(contentType ?? 'file', name ?? '')}</span> : <img src={`data:${contentType?.split(';')[0] ?? ''};base64,${base64}`} alt={alt} />}
      <div className="mocks-file-facts">
        {name === null ? null : <strong>{name}</strong>}
        <span>{facts.join(', ')}</span>
        <span>{formatBytes(size)}</span>
        {image && base64 === undefined ? <span>It is too large to show here.</span> : null}
      </div>
    </div>
  );
}
