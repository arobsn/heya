import { getAssistant, parseMention } from "./assistants";
import { completionsEnabled, defaultAssistant } from "./settings";
import { mentionSuggestions, questionCompletions } from "./suggestions";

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

  const url = assistant.queryUrl(question);

  switch (disposition) {
    case "currentTab":
      chrome.tabs.update({ url });
      break;
    case "newForegroundTab":
      chrome.tabs.create({ url });
      break;
    case "newBackgroundTab":
      chrome.tabs.create({ url, active: false });
      break;
  }
});
