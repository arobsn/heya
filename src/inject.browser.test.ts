import { $getRoot, createEditor } from "lexical";
import { registerPlainText } from "@lexical/plain-text";
import { schema } from "prosemirror-schema-basic";
import { EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import Quill from "quill";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deliverQuestion } from "./inject";

// Runs in a real Chromium: `execCommand`, paste events and editor libraries
// behave there the way they do on the assistants' sites, unlike in jsdom.

const QUESTION = "how do I center a div?";
const TIMEOUT = 1000;

type HeyaWindow = Window & { __heya?: string };

afterEach(() => {
  document.body.replaceChildren();
  delete (window as HeyaWindow).__heya;
});

function mount<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
}

/** A send button that reports what the composer held when it was clicked. */
function mountSubmit(read: () => string, attrs: Record<string, string> = {}) {
  const button = mount("button", { id: "send", ...attrs });
  const sent: string[] = [];
  button.addEventListener("click", () => sent.push(read()));
  return { button, sent };
}

/** Records what the composer held when Enter was pressed. */
function captureEnter(target: HTMLElement, read: () => string) {
  const sent: string[] = [];
  target.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter") sent.push(read());
    },
    { capture: true },
  );
  return sent;
}

/**
 * A textarea controlled like React does it: an instance-level `value` setter
 * records every value the app sets itself, and `input` events are ignored
 * unless the DOM value differs from that record.
 */
function mountReactTextarea() {
  const textarea = mount("textarea");
  const native = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!;
  let tracked = "";
  const app = { state: "" };
  Object.defineProperty(textarea, "value", {
    configurable: true,
    get: () => native.get!.call(textarea),
    set: (v: string) => {
      tracked = v;
      native.set!.call(textarea, v);
    },
  });
  textarea.addEventListener("input", () => {
    if (textarea.value === tracked) return;
    tracked = textarea.value;
    app.state = textarea.value;
  });
  return { textarea, app };
}

describe("deliverQuestion", () => {
  describe("editors", () => {
    it("should update a React-controlled textarea's state and click send", async () => {
      const { app } = mountReactTextarea();
      const { sent } = mountSubmit(() => app.state);

      const ok = await deliverQuestion(QUESTION, "textarea", "#send", TIMEOUT);

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
    });

    it("should replace a ProseMirror draft with the question and click send", async () => {
      const host = mount("div");
      const view = new EditorView(host, {
        state: EditorState.create({
          schema,
          doc: schema.node("doc", null, [
            schema.node("paragraph", null, [schema.text("old draft")]),
          ]),
        }),
      });
      const { sent } = mountSubmit(() => view.state.doc.textContent);

      const ok = await deliverQuestion(
        QUESTION,
        '.ProseMirror[contenteditable="true"]',
        "#send",
        TIMEOUT,
      );

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
      view.destroy();
    });

    it("should type the question into Lexical exactly once", async () => {
      const root = mount("div", { contenteditable: "true", class: "composer" });
      const editor = createEditor({
        namespace: "test",
        onError: (e) => {
          throw e;
        },
      });
      editor.setRootElement(root);
      const unregister = registerPlainText(editor);
      const read = () => editor.getEditorState().read(() => $getRoot().getTextContent());
      const sent = captureEnter(root, read);

      const ok = await deliverQuestion(QUESTION, ".composer", null, TIMEOUT);

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
      unregister();
      editor.setRootElement(null);
    });

    it("should type the question into Quill and press Enter", async () => {
      const host = mount("div");
      const quill = new Quill(host);
      const sent = captureEnter(document.body, () => quill.getText().trim());

      const ok = await deliverQuestion(
        QUESTION,
        '.ql-editor[contenteditable="true"]',
        null,
        TIMEOUT,
      );

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
    });
  });

  describe("send button", () => {
    it("should wait for a disabled send button to enable", async () => {
      const textarea = mount("textarea");
      const { button, sent } = mountSubmit(() => textarea.value, { disabled: "" });
      textarea.addEventListener("input", () => setTimeout(() => (button.disabled = false), 300));

      const ok = await deliverQuestion(QUESTION, "textarea", "#send", TIMEOUT);

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
    });

    it("should wait for an aria-disabled send button to enable", async () => {
      const textarea = mount("textarea");
      const { button, sent } = mountSubmit(() => textarea.value, { "aria-disabled": "true" });
      textarea.addEventListener("input", () =>
        setTimeout(() => button.removeAttribute("aria-disabled"), 300),
      );

      const ok = await deliverQuestion(QUESTION, "textarea", "#send", TIMEOUT);

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
    });

    it("should press Enter when the send button never shows up", async () => {
      const textarea = mount("textarea");
      const sent = captureEnter(textarea, () => textarea.value);

      const ok = await deliverQuestion(QUESTION, "textarea", "#missing", TIMEOUT);

      expect(ok).toBe(true);
      expect(sent).toEqual([QUESTION]);
    });
  });

  describe("composer", () => {
    it("should wait for a composer rendered after the page loads", async () => {
      setTimeout(() => mount("textarea"), 300);

      const ok = await deliverQuestion(QUESTION, "textarea", null, TIMEOUT);

      expect(ok).toBe(true);
      expect(document.querySelector("textarea")!.value).toBe(QUESTION);
    });

    it("should skip hidden composers", async () => {
      const hidden = mount("textarea", { style: "display: none" });
      const visible = mount("textarea");

      await deliverQuestion(QUESTION, "textarea", null, TIMEOUT);

      expect(hidden.value).toBe("");
      expect(visible.value).toBe(QUESTION);
    });

    it("should not send when the question couldn't be typed in", async () => {
      const composer = mount("div", { class: "composer" });
      composer.textContent = "Ask anything";
      const sent = captureEnter(composer, () => composer.innerText);

      const ok = await deliverQuestion(QUESTION, ".composer", null, TIMEOUT);

      expect(ok).toBe(false);
      expect(sent).toEqual([]);
      expect((window as HeyaWindow).__heya).toBeUndefined();
    });

    it("should send a multi-line question to a rich editor once", async () => {
      const host = mount("div");
      const view = new EditorView(host, { state: EditorState.create({ schema }) });
      const sent = captureEnter(host, () => view.state.doc.textContent);
      const question = "first line\nsecond line";

      const ok = await deliverQuestion(
        question,
        '.ProseMirror[contenteditable="true"]',
        null,
        TIMEOUT,
      );

      expect(ok).toBe(true);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toContain("second line");
      expect(sent[0].match(/second line/g)).toHaveLength(1);
      view.destroy();
    });

    it("should give up when the composer never shows up, and allow a retry", async () => {
      const started = performance.now();

      const ok = await deliverQuestion(QUESTION, "textarea", null, 300);

      expect(ok).toBe(false);
      expect(performance.now() - started).toBeGreaterThanOrEqual(290);
      expect((window as HeyaWindow).__heya).toBeUndefined();

      mount("textarea");
      expect(await deliverQuestion(QUESTION, "textarea", null, TIMEOUT)).toBe(true);
    });
  });

  describe("repeated calls", () => {
    it("should refuse a second call while the first is still delivering", async () => {
      setTimeout(() => mount("textarea"), 200);

      const [first, second] = await Promise.all([
        deliverQuestion(QUESTION, "textarea", null, TIMEOUT),
        deliverQuestion(QUESTION, "textarea", null, TIMEOUT),
      ]);

      expect([first, second]).toEqual([true, false]);
    });

    it("should not send again once the question was sent", async () => {
      const textarea = mount("textarea");
      const sent = captureEnter(textarea, () => textarea.value);
      await deliverQuestion(QUESTION, "textarea", null, TIMEOUT);
      const enter = vi.fn();
      textarea.addEventListener("keydown", enter);

      const ok = await deliverQuestion("another question", "textarea", null, TIMEOUT);

      expect(ok).toBe(true);
      expect(enter).not.toHaveBeenCalled();
      expect(sent).toEqual([QUESTION]);
    });
  });
});
