/**
 * Reads a settings key once and serves it from memory afterwards, refreshing the
 * cache when the key changes.
 */
function getCached<T>(key: string) {
  let cached: Promise<T> | undefined;

  chrome.storage.sync.onChanged.addListener((changes) => {
    if (key in changes) cached = Promise.resolve(changes[key].newValue as T);
  });

  return () => (cached ??= chrome.storage.sync.get(key).then((items) => items[key] as T));
}

function entry<T>(key: string) {
  return {
    get: getCached<T>(key),
    set: (value: unknown) => chrome.storage.sync.set({ [key]: value }),
  };
}

export const completionsEnabled = entry<boolean>("completions");
export const defaultAssistant = entry<string>("defaultAssistant");
