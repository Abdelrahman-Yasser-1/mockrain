/** Text that may go into a file or its address: line breaks stay, other control characters go, half letters become a sign, and it is cut at `max` letters. */
export const plainText = (text: string, max: number): string =>
  Array.from(text.replace(/\p{Surrogate}/gu, '\ufffd').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ''))
    .slice(0, max)
    .join('');

/** Text for XML: characters that XML has no place for are dropped, and the ones with a meaning are escaped. */
export const xmlText = (text: string): string =>
  text
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
