import { getAssistant, withoutTyping } from "./assistants";
import {
  assistantOrigins,
  clearPendingQuestion,
  loadPendingQuestion,
  requestAccess,
  type AskMessage,
} from "./permissions";
import "./access.css";

/**
 * Shown when a question goes to an assistant Heya isn't allowed to type into
 * yet. Site access can only be requested from a click, so this page asks for
 * it, then hands the question back to the background worker in this same tab.
 */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function main() {
  const id = location.hash.slice(1);
  const pending = await loadPendingQuestion(id);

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

    await clearPendingQuestion(id);
    const message: AskMessage = { type: "ask", ...pending };
    await chrome.runtime.sendMessage(message);
  });

  const other = $<HTMLButtonElement>("other");
  const fallback = withoutTyping(delivery, pending.question);
  other.textContent = fallback.copy
    ? `Copy question and open ${assistant.name}`
    : `Open ${assistant.name} with a link instead`;
  other.addEventListener("click", async () => {
    await clearPendingQuestion(id);
    if (fallback.copy) await navigator.clipboard.writeText(pending.question);
    location.replace(fallback.url);
  });
}

main();
