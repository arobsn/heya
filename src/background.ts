import {
  getAssistant,
  parseMention,
  type Assistant,
  type InjectDelivery,
  type Mention,
} from "./assistants";
import { deliverQuestion } from "./inject";
import {
  assistantOrigins,
  clearAccessRequest,
  hasAccess,
  loadAccessRequest,
  saveAccessRequest,
  savePendingQuestion,
  type AskMessage,
} from "./permissions";
import { askedOnce, completionsActive, defaultAssistant } from "./settings";
import { mentionSuggestions, questionCompletions } from "./suggestions";
import { openTab, type Target } from "./tabs";
import { clearUnsent, saveUnsent } from "./unsent";

/** The mentioned assistant, or the default one. */
async function resolveAssistant(mention: Mention | null): Promise<Assistant> {
  return mention?.assistant ?? getAssistant(await defaultAssistant.get());
}

let defaultSuggestionName: string | undefined;

async function updateDefaultSuggestion(text = "") {
  const { name } = await resolveAssistant(parseMention(text));
  if (name === defaultSuggestionName) return;

  defaultSuggestionName = name;
  chrome.omnibox.setDefaultSuggestion({ description: `Ask <match>${name}</match>` });
}

updateDefaultSuggestion();
chrome.storage.sync.onChanged.addListener((changes) => {
  if (defaultAssistant.key in changes) updateDefaultSuggestion();
});

chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  updateDefaultSuggestion(text);

  const mentions = mentionSuggestions(text);
  if (mentions.length > 0) {
    suggest(mentions);
    return;
  }

  if (!(await completionsActive())) return;

  const completions = await questionCompletions(text);
  if (completions) suggest(completions);
});

chrome.omnibox.onInputEntered.addListener(async (text, disposition) => {
  const mention = parseMention(text);
  const assistant = await resolveAssistant(mention);
  const question = mention ? mention.question : text.trim();
  if (!question) return;

  if (!(await askedOnce.get())) askedOnce.set(true);
  await ask(assistant, question, disposition);
});

// The popup got site access for a waiting question: ask it now.
chrome.permissions.onAdded.addListener(() => askWaitingQuestion());

async function askWaitingQuestion() {
  const request = await loadAccessRequest();
  if (!request) return;

  const assistant = getAssistant(request.assistantId);
  if (!(await hasAccess(assistantOrigins(assistant)))) return;

  await clearAccessRequest();
  await ask(assistant, request.question, request.disposition);
}

// Sent by the grant page once access is allowed: ask in that same tab.
chrome.runtime.onMessage.addListener((message: AskMessage, sender) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "ask") return;
  if (sender.tab?.id === undefined) return;

  ask(getAssistant(message.assistantId), message.question, { tabId: sender.tab.id });
});

async function ask(assistant: Assistant, question: string, target: Target) {
  const { delivery } = assistant;
  if (delivery.kind === "url") {
    await openTab(delivery.url(question), target);
    return;
  }

  if (!(await hasAccess(assistantOrigins(assistant)))) {
    await askForAccess(assistant, question, target);
    return;
  }

  const tab = await openTab(delivery.url, target);
  if (tab?.id !== undefined) injectWhenReady(tab.id, assistant, question, delivery);
}

/**
 * Site access can only be requested from a click, which the omnibox isn't, so
 * the popup asks for it. If the popup can't be opened (no focused window), a
 * page does instead.
 */
async function askForAccess(assistant: Assistant, question: string, target: Target) {
  if (typeof target === "string") {
    await saveAccessRequest({
      assistantId: assistant.id,
      question,
      disposition: target,
      createdAt: Date.now(),
    });
    if (await openPopup()) return;
    await clearAccessRequest();
  }

  await openGrantPage(assistant, question, target);
}

/**
 * Opens Heya's popup and checks it's really showing. `openPopup`'s promise
 * can't be trusted either way: it can hang, resolve without showing anything
 * (e.g. after Chrome's permission prompt closed the popup and took focus), or
 * show the popup late. So this waits for the popup itself, and gives up early
 * only if `openPopup` fails outright.
 */
async function openPopup(): Promise<boolean> {
  let failed = false;
  chrome.action.openPopup().catch(() => (failed = true));

  for (let i = 0; i < 20 && !failed; i++) {
    const popups = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.POPUP],
    });
    if (popups.length > 0) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

/**
 * Asks for site access in a tab, then asks the question in that same tab. The question waits in session storage, not in the URL,
 * to keep it out of the browser history.
 */
async function openGrantPage(assistant: Assistant, question: string, target: Target) {
  const id = crypto.randomUUID();
  await savePendingQuestion(id, { assistantId: assistant.id, question });

  // The page needs a click, so don't hide it in a background tab.
  await openTab(
    chrome.runtime.getURL(`grant.html#${id}`),
    target === "newBackgroundTab" ? "newForegroundTab" : target,
  );
}

const INJECT_WINDOW_MS = 30_000;
const COMPOSER_TIMEOUT_MS = 15_000;

/**
 * Types the question into the assistant's page once it has loaded. Retries on
 * every load of the tab for a while, since assistants often redirect (guest
 * pages, sign-in) before showing a composer. If it never gets typed in, the
 * question is kept as unsent for the popup to offer.
 */
function injectWhenReady(
  tabId: number,
  assistant: Assistant,
  question: string,
  delivery: InjectDelivery,
) {
  const host = new URL(delivery.url).hostname;
  /** The latest attempt, so the timeout doesn't report a question that's being sent. */
  let attempting = Promise.resolve(false);

  const finish = () => {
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
      return !!injection?.result;
    } catch {
      // The page navigated away mid-attempt or isn't ours to script; the next load retries.
      return false;
    }
  };

  const onUpdated = (id: number, info: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab) => {
    if (id !== tabId || info.status !== "complete") return;
    if (tab.url && new URL(tab.url).hostname !== host) return;
    attempting = attempt();
  };
  const onRemoved = (id: number) => id === tabId && finish();

  const giveUp = async () => {
    finish();
    if (!(await attempting)) await saveUnsent(tabId, { assistantId: assistant.id, question });
  };

  clearUnsent(tabId);
  const timer = setTimeout(giveUp, INJECT_WINDOW_MS);
  chrome.tabs.onUpdated.addListener(onUpdated);
  chrome.tabs.onRemoved.addListener(onRemoved);
}
