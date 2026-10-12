export interface Assistant {
  id: string;
  name: string;
  aliases: string[];
  queryUrl: (question: string) => string;
}

export const ASSISTANTS: Assistant[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    aliases: ["gpt", "chatgpt"],
    queryUrl: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`,
  },
  {
    id: "claude",
    name: "Claude",
    aliases: ["claude"],
    queryUrl: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`,
  },
  {
    id: "google",
    name: "google",
    aliases: ["google"],
    queryUrl: (q) => `https://www.google.com/search?udm=50&q=${encodeURIComponent(q)}`,
  },
  {
    id: "perplexity",
    name: "Perplexity",
    aliases: ["pplx", "perplexity"],
    queryUrl: (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "grok",
    name: "Grok",
    aliases: ["grok"],
    queryUrl: (q) => `https://grok.com/?q=${encodeURIComponent(q)}`,
  },
  {
    id: "lumo",
    name: "Lumo",
    aliases: ["lumo", "proton"],
    queryUrl: (q) => `https://lumo.proton.me/?q=${encodeURIComponent(q)}`,
  },
];

export interface Mention {
  assistant: Assistant;
  alias: string;
  question: string;
}

/**
 * Parses a leading assistant mention, e.g. "@claude how to center a div".
 * Returns null if the text doesn't start with a known alias.
 */
export function parseMention(text: string): Mention | null {
  const match = /^@(\S+)(?:\s+(.*))?$/s.exec(text.trim());
  if (!match) return null;

  const alias = match[1].toLowerCase();
  const assistant = ASSISTANTS.find((p) => p.aliases.includes(alias));
  if (!assistant) return null;

  return { assistant, alias: match[1], question: match[2]?.trim() ?? "" };
}

export function getAssistant(id: string): Assistant {
  return ASSISTANTS.find((p) => p.id === id) ?? ASSISTANTS[0];
}
