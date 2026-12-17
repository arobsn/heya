# Privacy Policy

_Last updated: December 17, 2026_

Heya is a browser extension that sends questions from the address bar to an AI assistant. It has no backend, no analytics, no tracking and no accounts. The developer collects no data about you. Heya does not log, sell, share, trade or transfer your data, and has no plans to.

## What Heya handles

Everything below happens in your browser. Nothing is sent to the developer.

- **Your questions.** When you type `hey` and a question, Heya sends it only to the assistant you chose, by opening that assistant's site. ChatGPT, Perplexity and Google AI Mode receive the question in the page address. For Claude, Grok, Lumo and Gemini, Heya opens the chat page and types the question into its message box. From then on, the assistant's own privacy policy applies.
- **Completions (optional, off by default).** When you turn them on, what you type after `hey` is sent to Google's suggestion service (`suggestqueries.google.com`) as you type, to suggest how your question might end. This is the same service Chrome's address bar uses. `@mentions` are removed first, so Google doesn't learn which assistant you're asking. Turning completions off stops this completely. Google's privacy policy applies to these requests.
- **Settings.** Your default assistant and whether completions are on are stored with `chrome.storage.sync`. If you're signed in to Chrome, Chrome may sync these settings across your devices.
- **Questions waiting for access.** If Heya needs your permission for a site before it can send a question, it keeps that question in `chrome.storage.session` until you decide. This storage is cleared when the browser closes.

## Permissions

Heya asks for no access to any website when you install it. It asks for access to a site only when a feature needs it, one site at a time:

- Google's suggestion service, when you turn completions on.
- claude.ai, grok.com, lumo.proton.me or gemini.google.com, when you pick that assistant as your default or first send it a question.

Heya only types into a tab it has just opened for your question. It can't read your browsing history, other pages, or anything you type outside the `hey` keyword. You can take back any access on the extension's details page at `chrome://extensions`.

## Chrome Web Store Limited Use

Heya's use of information follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements. Data is used only to provide Heya's single purpose: sending your question to the assistant you chose.

## Open source

Heya is open source under the MIT license, so you can check everything this policy says in the code: https://github.com/arobsn/heyext

## Changes and contact

If this policy changes, the new version will be published in this file and the date at the top will be updated. For questions, open an issue at https://github.com/arobsn/heyext/issues.
