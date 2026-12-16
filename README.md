# 👋 Heya

**Ask AI assistants straight from your browser's address bar.**

Type `hey`, press <kbd>Space</kbd>, ask your question, and it forwards it to the selected AI assistant. No new tab ritual, no clicking around chat UIs.

```
hey ⇥ how do I center a div                → your default assistant
hey ⇥ @claude how do I center a div        → Claude, just this once
```

- **`hey` omnibox keyword** — the address bar becomes an AI prompt box.
- **@mentions** — route a single question to a specific assistant with a leading mention.
- **Query completions** — Google-style suggestions of your question as you type, powered by the same endpoint Google's own search box uses. Off by default; turn them on in the popup.

## Assistants

| Assistant  | Mention                | Opens             |
| ---------- | ---------------------- | ----------------- |
| ChatGPT    | `@gpt`, `@chatgpt`     | chatgpt.com       |
| Gemini     | `@gemini`              | gemini.google.com |
| Grok       | `@grok`                | grok.com          |
| Claude     | `@claude`              | claude.ai         |
| Perplexity | `@pplx`, `@perplexity` | perplexity.ai     |
| Google     | `@google`              | Google AI Mode    |
| Lumo       | `@lumo`, `@proton`     | lumo.proton.me    |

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

- **Your questions** go to exactly one place: the assistant you send them to. ChatGPT, Perplexity and Google receive them in the URL that opens; for the others (Claude, Grok, Lumo and Gemini), Heya opens the plain chat page and types the question into its message box. Nothing is logged or sent anywhere else.
- **Query completions**, while enabled, send what you've typed after `hey` to Google's suggest endpoint (`suggestqueries.google.com`) on each keystroke — the same endpoint Chrome's own address bar uses. `@mentions` are stripped first, so Google never sees which assistant you're targeting. They're off until you tick _"Suggest completions while typing"_ in the popup; unticking it stops this traffic entirely and gives the access back.
- **Your settings** (default assistant, completions toggle) are stored via `chrome.storage.sync`, which Chrome may sync across your signed-in devices. They never leave Google's browser sync.

At install, Heya asks for no access to any website: only `storage` for the settings above and `scripting` to type into assistants' pages. Site access is requested when you need it, one site at a time:

- **Google's suggest endpoint**, when you turn completions on.
- **The sites of the assistants Heya types into** (claude.ai, grok.com, lumo.proton.me, gemini.google.com), when you pick one of them as your default, or the first time you ask it a question (Heya's popup opens and asks). Heya only ever types into a tab it just opened for your question.

You can withdraw any of these from the extension's details page in `chrome://extensions`. Heya cannot read your browsing history, other pages, or anything you type outside the `hey` keyword.

## Development

```sh
pnpm build    # type-check + production build into dist/
```

Built with Vue 3, TypeScript, Vite, Tailwind and shadcn-vue. The layout:

```
public/manifest.json   MV3 manifest (omnibox keyword, worker, popup)
src/background.ts      Omnibox events: routing, suggestions, completions
src/assistants.ts      Assistant registry (+ how each receives a question) + @mention parsing
src/inject.ts          Types a question into an assistant's page, for those without a working ?q=
src/permissions.ts     Which sites each feature needs, requested at runtime
src/settings.ts        chrome.storage.sync access with in-memory caching
src/App.vue            Popup UI (default assistant, completions toggle)
src/tabs.ts            Opening pages per the omnibox disposition
src/Grant.vue          Asks for site access in a tab, when the popup can't open
src/style.css          Theme tokens shared by the popup and the grant page
src/components/        The address bar illustration, plus shadcn-vue components in ui/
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

If it doesn't (no `?q=`, the parameter gets lost on a redirect, or it asks for confirmation), have Heya type the question in. Give a CSS selector for the message box and, optionally, for the send button (Enter is pressed otherwise), and add the site to `optional_host_permissions` in `public/manifest.json` (a test checks this). Optional permissions are asked for when needed, so adding one never disables the extension for existing users on update:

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

## License

[MIT](LICENSE)
