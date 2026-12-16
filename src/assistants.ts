/**
 * How a question reaches an assistant:
 * - `url`: the assistant reads it from the URL (e.g. `?q=`) and sends it itself.
 * - `inject`: open `url`, then type the question into the `composer` element and
 *   press the `submit` button (or Enter). For assistants whose `?q=` is missing,
 *   dropped on redirect, or stops at a confirmation step.
 */
export type Delivery =
  | { kind: "url"; url: (question: string) => string }
  | InjectDelivery;

export interface InjectDelivery {
  kind: "inject";
  url: string;
  composer: string;
  submit?: string;
  /** Opened instead if the question couldn't be typed in, so it isn't lost. */
  fallbackUrl?: (question: string) => string;
}

/**
 * How to ask without typing into the page: open the fallback link if there is
 * one, otherwise open the assistant with the question on the clipboard.
 */
export function withoutTyping(delivery: InjectDelivery, question: string) {
  return delivery.fallbackUrl
    ? { url: delivery.fallbackUrl(question), copy: false }
    : { url: delivery.url, copy: true };
}

export interface Assistant {
  id: string;
  name: string;
  aliases: string[];
  delivery: Delivery;
}

const viaUrl = (url: (q: string) => string): Delivery => ({ kind: "url", url });

export const ASSISTANTS: Assistant[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    aliases: ["gpt", "chatgpt"],
    delivery: viaUrl((q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`),
  },
  {
    id: "claude",
    name: "Claude",
    aliases: ["claude"],
    // ?q= prefills, but Claude holds it behind a "Use caution" warning
    delivery: {
      kind: "inject",
      url: "https://claude.ai/new",
      composer: '.ProseMirror[contenteditable="true"]',
      fallbackUrl: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`,
    },
  },
  {
    id: "google",
    name: "Google",
    aliases: ["google"],
    delivery: viaUrl((q) => `https://www.google.com/search?udm=50&q=${encodeURIComponent(q)}`),
  },
  {
    id: "perplexity",
    name: "Perplexity",
    aliases: ["pplx", "perplexity"],
    delivery: viaUrl((q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}`),
  },
  {
    id: "grok",
    name: "Grok",
    aliases: ["grok"],
    // ?q= prefills, but Grok asks "Send this message?" before sending
    delivery: {
      kind: "inject",
      url: "https://grok.com/",
      composer: '.ProseMirror[contenteditable="true"]',
      submit: 'button[data-testid="chat-submit"]',
      fallbackUrl: (q) => `https://grok.com/?q=${encodeURIComponent(q)}`,
    },
  },
  {
    id: "lumo",
    name: "Lumo",
    aliases: ["lumo", "proton"],
    delivery: {
      kind: "inject",
      url: "https://lumo.proton.me/",
      composer: ".composer",
    },
  },
  {
    id: "gemini",
    name: "Gemini",
    aliases: ["gemini"],
    // No ?q= support
    delivery: {
      kind: "inject",
      url: "https://gemini.google.com/app",
      composer: '.ql-editor[contenteditable="true"]',
    },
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
