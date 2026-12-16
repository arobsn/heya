import { getAssistant, parseMention, type Delivery } from "./assistants";
import { deliverQuestion } from "./inject";
import { completionsEnabled, defaultAssistant } from "./settings";
import { mentionSuggestions, questionCompletions } from "./suggestions";

type Disposition = `${chrome.omnibox.OnInputEnteredDisposition}`;

async function updateDefaultSuggestion(text = "") {
  const mention = parseMention(text);
  const assistant = mention?.assistant ?? getAssistant(await defaultAssistant.get());

  chrome.omnibox.setDefaultSuggestion({ description: `Ask <match>${assistant.name}</match>` });
}

updateDefaultSuggestion();
chrome.storage.sync.onChanged.addListener(() => updateDefaultSuggestion());

chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  await updateDefaultSuggestion(text);

  const mentions = mentionSuggestions(text);
  if (mentions.length > 0) {
    suggest(mentions);
    return;
  }

  if (!(await completionsEnabled.get())) return;

  const completions = await questionCompletions(text);
  if (completions) suggest(completions);
});

chrome.omnibox.onInputEntered.addListener(async (text, disposition) => {
  const mention = parseMention(text);
  const assistant = mention?.assistant ?? getAssistant(await defaultAssistant.get());
  const question = mention ? mention.question : text.trim();
  if (!question) return;

  await ask(assistant.delivery, question, disposition);
});

async function ask(
  delivery: Delivery,
  question: string,
  disposition: Disposition,
) {
  if (delivery.kind === "url") {
    await openTab(delivery.url(question), disposition);
    return;
  }

  const tab = await openTab(delivery.url, disposition);
  if (tab?.id !== undefined) injectWhenReady(tab.id, question, delivery);
}

async function openTab(url: string, disposition: Disposition) {
  switch (disposition) {
    case "currentTab":
      return chrome.tabs.update({ url });
    case "newForegroundTab":
      return chrome.tabs.create({ url });
    case "newBackgroundTab":
      return chrome.tabs.create({ url, active: false });
  }
}

const INJECT_WINDOW_MS = 30_000;
const COMPOSER_TIMEOUT_MS = 15_000;

/**
 * Types the question into the assistant's page once it has loaded. Retries on
 * every load of the tab for a while, since assistants often redirect (guest
 * pages, sign-in) before showing a composer.
 */
function injectWhenReady(
  tabId: number,
  question: string,
  delivery: Extract<Delivery, { kind: "inject" }>,
) {
  const host = new URL(delivery.url).hostname;
  let finished = false;

  const finish = () => {
    finished = true;
    clearTimeout(timer);
    chrome.tabs.onUpdated.removeListener(onUpdated);
    chrome.tabs.onRemoved.removeListener(onRemoved);
  };

  const attempt = async () => {
    try {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId },
        func: deliverQuestion,
        args: [question, delivery.composer, delivery.submit ?? null, COMPOSER_TIMEOUT_MS],
      });
      if (injection?.result) finish();
    } catch {
      // The page navigated away mid-attempt or isn't ours to script; the next load retries.
    }
  };

  const onUpdated = (id: number, info: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab) => {
    if (finished || id !== tabId || info.status !== "complete") return;
    if (tab.url && new URL(tab.url).hostname !== host) return;
    attempt();
  };
  const onRemoved = (id: number) => id === tabId && finish();

  const giveUp = () => {
    finish();
    if (delivery.fallbackUrl) chrome.tabs.update(tabId, { url: delivery.fallbackUrl(question) });
  };

  const timer = setTimeout(giveUp, INJECT_WINDOW_MS);
  chrome.tabs.onUpdated.addListener(onUpdated);
  chrome.tabs.onRemoved.addListener(onRemoved);
}
