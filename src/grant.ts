import { getAssistant } from "./assistants";
import {
  assistantOrigins,
  requestAccess,
  type AskMessage,
  type PendingQuestion,
} from "./permissions";

/**
 * Shown when a question goes to an assistant Heya isn't allowed to type into
 * yet. Site access can only be requested from a click, so this page asks for
 * it, then hands the question back to the background worker in this same tab.
 */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function main() {
  const key = `pending:${location.hash.slice(1)}`;
  const pending = (await chrome.storage.session.get(key))[key] as PendingQuestion | undefined;

  if (!pending) {
    $("title").textContent = "Nothing to ask";
    $("explanation").textContent =
      "This question was already sent, or it expired when the browser restarted.";
    return;
  }

  const assistant = getAssistant(pending.assistantId);
  const { delivery } = assistant;
  if (delivery.kind !== "inject") return;

  const host = new URL(delivery.url).hostname;
  $("title").textContent = `Allow Heya to type into ${assistant.name}?`;
  $("explanation").textContent =
    `${assistant.name} can't receive questions from a link, so Heya types them into ${host} ` +
    `for you. It only does this in tabs it opens for your questions. You'll only be asked once.`;
  $("question").textContent = pending.question;
  $("question").hidden = false;
  $("actions").hidden = false;

  const allow = $<HTMLButtonElement>("allow");
  allow.textContent = `Allow and ask ${assistant.name}`;
  allow.addEventListener("click", async () => {
    // The request must come straight from the click, before any other await.
    const granted = await requestAccess(assistantOrigins(assistant));
    if (!granted) {
      $("status").textContent = `Without access, Heya can't type into ${assistant.name}.`;
      return;
    }

    await chrome.storage.session.remove(key);
    const message: AskMessage = { type: "ask", ...pending };
    await chrome.runtime.sendMessage(message);
  });

  const other = $<HTMLButtonElement>("other");
  const { fallbackUrl } = delivery;
  other.textContent = fallbackUrl
    ? `Open ${assistant.name} with a link instead`
    : `Copy question and open ${assistant.name}`;
  other.addEventListener("click", async () => {
    await chrome.storage.session.remove(key);
    if (fallbackUrl) {
      location.replace(fallbackUrl(pending.question));
    } else {
      await navigator.clipboard.writeText(pending.question);
      location.replace(delivery.url);
    }
  });
}

main();
