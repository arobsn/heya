import { getSelectedProvider, parseMention, PROVIDERS } from "./providers";

function mentionSuggestions(text: string): chrome.omnibox.SuggestResult[] {
  const match = /^\s*@(\S*)$/.exec(text);
  if (!match) return [];

  const partial = match[1].toLowerCase();
  return PROVIDERS.flatMap((provider) => {
    const alias = provider.aliases.find((a) => a.startsWith(partial));
    if (!alias) return [];

    return {
      content: `@${alias} `,
      description: `<match>@${alias}</match> <dim>— ask ${provider.name}</dim>`,
    };
  });
}

function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function updateDefaultSuggestion(text = "") {
  const mention = parseMention(text);
  const provider = mention?.provider ?? (await getSelectedProvider());

  let question = mention ? escapeXml(mention.question) : "%s";
  if (question) question = `: ${question}`;

  chrome.omnibox.setDefaultSuggestion({
    description: `Ask <match>${provider.name}</match>${question}`,
  });
}

updateDefaultSuggestion();
chrome.storage.sync.onChanged.addListener(() => updateDefaultSuggestion());

chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  await updateDefaultSuggestion(text);
  suggest(mentionSuggestions(text));
});

chrome.omnibox.onInputEntered.addListener(async (text, disposition) => {
  const mention = parseMention(text);
  const provider = mention?.provider ?? (await getSelectedProvider());
  const question = mention ? mention.question : text.trim();
  if (!question) return;

  const url = provider.queryUrl(question);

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
