/** The prefix saved settings used before the app was renamed. */
const OLD_PREFIX = 'mockyard.';
const PREFIX = 'mockrain.';

/**
 * Moves settings saved under the old prefix to the current one, so drafts, tips and layout survive the rename. A value
 * already saved under the new name wins. Call it before the first render: screens read their settings when they mount.
 */
export function moveRenamedSettings(port?: Storage): void {
  try {
    const storage = port ?? window.localStorage;
    const old = Array.from({ length: storage.length }, (_, index) => storage.key(index))
      .filter((key): key is string => key?.startsWith(OLD_PREFIX) === true);
    for (const key of old) {
      const value = storage.getItem(key);
      const renamed = PREFIX + key.slice(OLD_PREFIX.length);
      // The old copy goes only once the new one is saved, so a full storage loses nothing.
      if (value !== null && storage.getItem(renamed) === null) storage.setItem(renamed, value);
      storage.removeItem(key);
    }
  } catch {
    // Without storage, or without room in it, the app starts with its defaults and the old keys stay.
  }
}
