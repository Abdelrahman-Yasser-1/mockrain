import { TURN_MS } from './limits.ts';

/** Gives other requests their turn when the last one was a few milliseconds ago. Call it often in long work. */
export function turnTaker(): () => Promise<void> | undefined {
  let last = performance.now();
  return () => {
    if (performance.now() - last <= TURN_MS) return undefined;
    return new Promise<void>((next) =>
      setImmediate(() => {
        last = performance.now();
        next();
      }),
    );
  };
}
