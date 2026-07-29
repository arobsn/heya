import { getProvider, parseMention, PROVIDERS } from "./providers";
import { completionsEnabled, defaultAssistant } from "./settings";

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

const XML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

let completionCancellationToken: AbortController | undefined;

async function questionCompletions(text: string): Promise<chrome.omnibox.SuggestResult[] | null> {
  const mention = parseMention(text);
  const question = (mention ? mention.question : text).trim().toLowerCase();
  if (!question) return [];

  completionCancellationToken?.abort();
  completionCancellationToken = new AbortController();

  let completions: string[];
  try {
    const res = await fetch(
      `https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(question)}`,
      { signal: completionCancellationToken.signal },
    );
    [, completions] = (await res.json()) as [string, string[]];
  } catch {
    return null;
  }

  const prefix = mention ? `@${mention.alias} ` : "";
  return completions.slice(0, 5).map((completion) => ({
    content: prefix + completion,
    description: completion.startsWith(question)
      ? `<match>${escapeXml(question)}</match>${escapeXml(completion.slice(question.length))}`
      : escapeXml(completion),
  }));
}

async function updateDefaultSuggestion(text = "") {
  const mention = parseMention(text);
  const provider = mention?.provider ?? getProvider(await defaultAssistant.get());

  chrome.omnibox.setDefaultSuggestion({ description: `Ask <match>${provider.name}</match>` });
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
  const provider = mention?.provider ?? getProvider(await defaultAssistant.get());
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
