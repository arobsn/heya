import { parseMention, ASSISTANTS } from "./assistants";

export function mentionSuggestions(text: string): chrome.omnibox.SuggestResult[] {
  const match = /^\s*@(\S*)$/.exec(text);
  if (!match) return [];

  const partial = match[1].toLowerCase();
  return ASSISTANTS.flatMap((assistant) => {
    const alias = assistant.aliases.find((a) => a.startsWith(partial));
    if (!alias) return [];

    return {
      content: `@${alias} `,
      description: `<match>@${alias}</match> <dim>— ask ${assistant.name}</dim>`,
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

export function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

let completionCancellationToken: AbortController | undefined;

export async function questionCompletions(
  text: string,
): Promise<chrome.omnibox.SuggestResult[] | null> {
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
