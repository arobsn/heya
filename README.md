# 👋 Hey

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
| Gemini     | `@gemini`, `@google`   | Google AI Mode¹ |

¹ Gemini's app doesn't accept a question via URL, so this entry uses Google's Gemini-powered [AI Mode](https://www.google.com/search?udm=50&q=) instead.

## Usage

| You type…                            | What happens                                                 |
| ------------------------------------ | ------------------------------------------------------------ |
| `hey ⇥ explain monads`               | Opens the question in your **default assistant**             |
| `hey ⇥ @pplx best ssd 2026`          | Routes to **Perplexity**, mention stripped from the question |
| `hey ⇥ @cl…`                         | Suggests matching assistants; pick one and keep typing       |
| <kbd>Enter</kbd>                     | Opens in the current tab                                     |
| <kbd>Ctrl/Cmd</kbd>+<kbd>Enter</kbd> | Opens in a new tab                                           |

## Privacy

Hey has no backend, no analytics, and no tracking. Everything runs locally in your browser:

- **Your questions** go to exactly one place: the assistant you send them to, as part of the URL that opens. Nothing is logged or sent anywhere else.
- **Query completions**, while enabled, send what you've typed after `hey` to Google's suggest endpoint (`suggestqueries.google.com`) on each keystroke — the same endpoint Chrome's own address bar uses. `@mentions` are stripped first, so Google never sees which assistant you're targeting. Untick _"Suggest completions while typing"_ in the popup and this traffic stops entirely.
- **Your settings** (default assistant, completions toggle) are stored via `chrome.storage.sync`, which Chrome may sync across your signed-in devices. They never leave Google's browser sync.

The extension requests only two permissions: `storage` for the settings above, and host access to `suggestqueries.google.com` for completions. It cannot read your browsing history, page content, or anything you type outside the `hey` keyword.

## Development

```sh
pnpm build    # type-check + production build into dist/
```

Built with Vue 3, TypeScript, and Vite. The layout:

```
public/manifest.json   MV3 manifest (omnibox keyword, worker, popup)
src/background.ts      Omnibox events: routing, suggestions, completions
src/assistants.ts      Assistant registry + @mention parsing
src/settings.ts        chrome.storage.sync access with in-memory caching
src/App.vue            Popup UI (default assistant, completions toggle)
```

### Adding an assistant

One entry in `src/assistants.ts`:

```ts
{
  id: "example",
  name: "Example",
  aliases: ["ex", "example"],
  queryUrl: (q) => `https://example.ai/chat?q=${encodeURIComponent(q)}`,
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
