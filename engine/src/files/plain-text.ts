/** Text that may go into a file or its address: line breaks stay, other control characters go, half letters become a sign, and it is cut at `max` letters. */
export const plainText = (text: string, max: number): string =>
  Array.from(text.replace(/\p{Surrogate}/gu, '\ufffd').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ''))
    .slice(0, max)
    .join('');
