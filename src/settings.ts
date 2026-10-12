import { ASSISTANTS } from "./assistants";

/**
 * Reads a settings key once and serves it from memory afterwards, refreshing the
 * cache when the key changes.
 */
function getCached<T>(key: string, defaultVal: T) {
  let cached: Promise<T> | undefined;

  chrome.storage.sync.onChanged.addListener((changes) => {
    if (key in changes) cached = Promise.resolve(changes[key].newValue as T);
  });

  return () =>
    (cached ??= chrome.storage.sync.get(key).then((items) => (items[key] as T) || defaultVal));
}

function entry<T>(key: string, defaultVal: T) {
  return {
    get: getCached<T>(key, defaultVal),
    set: (value: unknown) => chrome.storage.sync.set({ [key]: value }),
  };
}

export const completionsEnabled = entry("completions", true);
export const defaultAssistant = entry("defaultAssistant", ASSISTANTS[0].id);
