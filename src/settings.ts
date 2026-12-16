import { ASSISTANTS } from "./assistants";
import { COMPLETIONS_ORIGINS, hasAccess } from "./permissions";

/**
 * A sync-storage setting. Reads the key once and serves it from memory
 * afterwards, refreshing the cache when the key changes.
 */
function entry<T>(key: string, defaultVal: T) {
  let cached: Promise<T> | undefined;

  chrome.storage.sync.onChanged.addListener((changes) => {
    if (key in changes) cached = Promise.resolve(changes[key].newValue as T);
  });

  return {
    key,
    get: () =>
      (cached ??= chrome.storage.sync.get(key).then((items) => (items[key] as T) || defaultVal)),
    set: (value: T) => chrome.storage.sync.set({ [key]: value }),
  };
}

// Off until the popup checkbox grants access to Google's suggest endpoint
export const completionsEnabled = entry("completions", false);
export const defaultAssistant = entry<string>("defaultAssistant", ASSISTANTS[0].id);
// Set on the first question asked through `hey`; the popup's demo gives way to a hint after that
export const askedOnce = entry("askedOnce", false);

/** Completions are on only while the setting is on and Google's endpoint is allowed. */
export async function completionsActive(): Promise<boolean> {
  return (await completionsEnabled.get()) && (await hasAccess(COMPLETIONS_ORIGINS));
}
