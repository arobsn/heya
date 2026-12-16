# 👋 Heya

**Ask AI assistants straight from your browser's address bar.**

Type `hey`, press <kbd>Tab</kbd>, ask your question, and it forwards it to the selected AI assistant. No new tab ritual, no clicking around chat UIs.

```
hey ⇥ how do I center a div                → your default assistant
hey ⇥ @claude how do I center a div        → Claude, just this once
```

- **`hey` omnibox keyword** — the address bar becomes an AI prompt box.
- **@mentions** — route a single question to a specific assistant with a leading mention.
- **Query completions** — Google-style suggestions of your question as you type, powered by the same endpoint Google's own search box uses. If you care about privacy, you can turn this off.

## Assistants

| Assistant  | Mention                | Opens           |
| ---------- | ---------------------- | --------------- |
| ChatGPT    | `@gpt`, `@chatgpt`     | chatgpt.com     |
| Claude     | `@claude`              | claude.ai       |
| Perplexity | `@pplx`, `@perplexity` | perplexity.ai   |
| Grok       | `@grok`                | grok.com        |
| Lumo       | `@lumo`, `@proton`     | lumo.proton.me  |
| Google     | `@google`              | Google AI Mode  |

## Usage

| You type…                            | What happens                                                 |
| ------------------------------------ | ------------------------------------------------------------ |
| `hey ⇥ explain monads`               | Opens the question in your **default assistant**             |
| `hey ⇥ @pplx best ssd 2026`          | Routes to **Perplexity**, mention stripped from the question |
| `hey ⇥ @cl…`                         | Suggests matching assistants; pick one and keep typing       |
| <kbd>Enter</kbd>                     | Opens in the current tab                                     |
| <kbd>Ctrl/Cmd</kbd>+<kbd>Enter</kbd> | Opens in a new tab                                           |

## Privacy

Heya has no backend, no analytics, and no tracking. Everything runs locally in your browser:

- **Your questions** go to exactly one place: the assistant you send them to. Most assistants receive them in the URL that opens; for Claude, Grok and Lumo, Heya opens the plain chat page and types the question into its message box. Nothing is logged or sent anywhere else.
- **Query completions**, while enabled, send what you've typed after `hey` to Google's suggest endpoint (`suggestqueries.google.com`) on each keystroke — the same endpoint Chrome's own address bar uses. `@mentions` are stripped first, so Google never sees which assistant you're targeting. Untick _"Suggest completions while typing"_ in the popup and this traffic stops entirely.
- **Your settings** (default assistant, completions toggle) are stored via `chrome.storage.sync`, which Chrome may sync across your signed-in devices. They never leave Google's browser sync.

The extension requests only what it needs: `storage` for the settings above, host access to `suggestqueries.google.com` for completions, and `scripting` with host access to `claude.ai`, `grok.com` and `lumo.proton.me` so it can type your question into those three sites. It only ever runs in a tab it just opened for your question. It cannot read your browsing history, other pages, or anything you type outside the `hey` keyword.

## Development

```sh
pnpm build    # type-check + production build into dist/
```

Built with Vue 3, TypeScript, and Vite. The layout:

```
public/manifest.json   MV3 manifest (omnibox keyword, worker, popup)
src/background.ts      Omnibox events: routing, suggestions, completions
src/assistants.ts      Assistant registry (+ how each receives a question) + @mention parsing
src/inject.ts          Types a question into an assistant's page, for those without a working ?q=
src/settings.ts        chrome.storage.sync access with in-memory caching
src/App.vue            Popup UI (default assistant, completions toggle)
```

### Adding an assistant

One entry in `src/assistants.ts`. If the assistant takes the question from its URL and sends it on its own:

```ts
{
  id: "example",
  name: "Example",
  aliases: ["ex", "example"],
  delivery: viaUrl((q) => `https://example.ai/chat?q=${encodeURIComponent(q)}`),
}
```

If it doesn't (no `?q=`, the parameter gets lost on a redirect, or it asks for confirmation), have Heya type the question in. Give a CSS selector for the message box and, optionally, for the send button (Enter is pressed otherwise), and add the site to `host_permissions` in `public/manifest.json`:

```ts
delivery: {
  kind: "inject",
  url: "https://example.ai/",
  composer: 'textarea[aria-label="Message"]',
  submit: 'button[aria-label="Send"]',
}
```

The popup dropdown, mention routing, and autocompletion all pick it up automatically.

## Side-loading

```sh
pnpm install
pnpm build
```

Then in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. **Load unpacked** → select the `dist/` folder
