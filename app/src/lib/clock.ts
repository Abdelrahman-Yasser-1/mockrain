/** A clock time with its seconds, always as wide, so the times of a column stand under each other. */
export const clockTime = (at: string | number | Date): string => new Date(at).toLocaleTimeString('en-GB', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** A date with its time, without the seconds. */
export const dateAndTime = (at: string | number | Date): string =>
  new Date(at).toLocaleString([], { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
