import { lazy, useState, type ComponentType } from 'react';

export type ReadyLazy<P extends object> = ComponentType<P> & Readonly<{
  /** Loads the part ahead of time. A load that fails says nothing: it is tried again when the part shows. */
  load: () => Promise<void>;
}>;

/**
 * `lazy` for a part that can be loaded before it shows (T17.K3). React draws what stands in for a lazy part even when its
 * code is there already, and then keeps that for 300 ms. A part that was loaded before is drawn at once.
 */
export function readyLazy<P extends object>(load: () => Promise<ComponentType<P>>): ReadyLazy<P> {
  let ready: ComponentType<P> | undefined;
  let loading: Promise<ComponentType<P>> | undefined;
  const get = () => {
    loading ??= load().then(
      (part) => {
        ready = part;
        return part;
      },
      (error: unknown) => {
        loading = undefined;
        throw error;
      },
    );
    return loading;
  };
  const Later = lazy(() => get().then((part) => ({ default: part })));
  function Part(props: P) {
    // Chosen once, because another component in the same place would start with a new state.
    const [Chosen] = useState<ComponentType<P>>(() => ready ?? Later);
    return <Chosen {...props} />;
  }
  return Object.assign(Part, { load: () => get().then(() => undefined, () => undefined) });
}
