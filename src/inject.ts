/**
 * Types `question` into an assistant's composer and sends it.
 *
 * Runs inside the assistant's page via `chrome.scripting.executeScript`, which
 * serializes the function: it must stay self-contained (no imports or outer
 * variables). Resolves true once the question was sent, false if the composer
 * never showed up (e.g. a login wall) or another call is already delivering.
 */
export async function deliverQuestion(
  question: string,
  composerSelector: string,
  submitSelector: string | null,
  timeoutMs: number,
): Promise<boolean> {
  type HeyaWindow = Window & { __heya?: "delivering" | "sent" };
  const w = window as HeyaWindow;
  if (w.__heya === "sent") return true;
  if (w.__heya === "delivering") return false;
  w.__heya = "delivering";

  const isVisible = (el: Element) => el.getClientRects().length > 0;

  const waitFor = <T>(probe: () => T | null, ms: number) =>
    new Promise<T | null>((resolve) => {
      const found = probe();
      if (found) return resolve(found);

      const observer = new MutationObserver(() => {
        const found = probe();
        if (found) done(found);
      });
      const timer = setTimeout(() => done(probe()), ms);
      const done = (result: T | null) => {
        observer.disconnect();
        clearTimeout(timer);
        resolve(result);
      };
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });
    });

  const composer = await waitFor(
    () => [...document.querySelectorAll<HTMLElement>(composerSelector)].find(isVisible) ?? null,
    timeoutMs,
  );
  if (!composer) {
    w.__heya = undefined;
    return false;
  }

  const isField = composer instanceof HTMLTextAreaElement || composer instanceof HTMLInputElement;
  const currentText = () => (isField ? composer.value : composer.innerText);
  // Editors render line breaks their own way (paragraphs, <br>), so compare
  // text with whitespace collapsed.
  const collapse = (text: string) => text.replace(/\s+/g, " ").trim();
  const holdsQuestion = () => collapse(currentText()).includes(collapse(question)) || null;

  composer.focus();
  if (isField) {
    // Frameworks like React track `.value`; the native setter + an input event
    // is what makes them notice the change.
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(composer), "value")?.set;
    setter?.call(composer, question);
    composer.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    // Rich editors (ProseMirror, Lexical, ...) handle real editing commands.
    document.execCommand("selectAll");
    document.execCommand("insertText", false, question);
    // Some editors (Lexical, ...) render the inserted text a moment later:
    // pasting before then would type the question twice.
    if (!(await waitFor(holdsQuestion, 500))) {
      const data = new DataTransfer();
      data.setData("text/plain", question);
      composer.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }
  }

  // Don't send unless the question really is in there, not just a placeholder
  // or an old draft.
  if (!(await waitFor(holdsQuestion, 1000))) {
    w.__heya = undefined;
    return false;
  }

  // Send buttons usually stay disabled until the editor's state catches up.
  const button = submitSelector
    ? await waitFor(() => {
        const b = document.querySelector<HTMLButtonElement>(submitSelector);
        return b && !b.disabled && b.getAttribute("aria-disabled") !== "true" ? b : null;
      }, 3000)
    : null;

  if (button) {
    button.click();
  } else {
    const init = {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    };
    composer.dispatchEvent(new KeyboardEvent("keydown", init));
    composer.dispatchEvent(new KeyboardEvent("keypress", init));
    composer.dispatchEvent(new KeyboardEvent("keyup", init));
  }

  w.__heya = "sent";
  return true;
}
