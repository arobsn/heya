import type { PendingQuestion } from "./permissions";

/**
 * A question Heya couldn't type into an assistant's page (e.g. a sign-in wall
 * was in the way), kept per tab so it isn't lost. The tab's toolbar badge
 * points the user to the popup, which offers to copy it.
 */
const unsentKey = (tabId: number) => `unsent:${tabId}`;

export async function saveUnsent(tabId: number, unsent: PendingQuestion) {
  await chrome.storage.session.set({ [unsentKey(tabId)]: unsent });
  await chrome.action.setBadgeText({ tabId, text: "!" });
}

export async function loadUnsent(tabId: number): Promise<PendingQuestion | undefined> {
  const key = unsentKey(tabId);
  return (await chrome.storage.session.get(key))[key] as PendingQuestion | undefined;
}

export async function clearUnsent(tabId: number) {
  await chrome.storage.session.remove(unsentKey(tabId));
  // The tab may be gone already, taking its badge with it.
  await chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
}
