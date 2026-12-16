export type Disposition = `${chrome.omnibox.OnInputEnteredDisposition}`;

/** Where to open a page: per the omnibox disposition, or in a given tab. */
export type Target = Disposition | { tabId: number };

export async function openTab(url: string, target: Target) {
  if (typeof target === "object") return chrome.tabs.update(target.tabId, { url });

  switch (target) {
    case "currentTab":
      return chrome.tabs.update({ url });
    case "newForegroundTab":
      return chrome.tabs.create({ url });
    case "newBackgroundTab":
      return chrome.tabs.create({ url, active: false });
  }
}
