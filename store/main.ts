/**
 * Renders one Chrome Web Store image per page load: `?shot=<name>`. The popup is the
 * real App.vue, so the extension APIs it calls are stubbed with the state each shot needs.
 */
import "./store.css";

const shot = new URLSearchParams(location.search).get("shot") ?? "hero";

const sync: Record<string, unknown> = { defaultAssistant: "chatgpt", completions: true };
const session: Record<string, unknown> =
  shot === "privacy"
    ? {
        accessRequest: {
          assistantId: "claude",
          question: "what's the difference between a latte and a flat white",
          disposition: "currentTab",
          createdAt: Date.now(),
        },
      }
    : {};

const pick = (store: Record<string, unknown>, key: string) =>
  Promise.resolve(key in store ? { [key]: store[key] } : {});
const noopEvent = { addListener() {}, removeListener() {} };

Object.assign(globalThis, {
  chrome: {
    runtime: { getManifest: () => ({ version: "0.1.0" }) },
    storage: {
      sync: {
        get: (key: string) => pick(sync, key),
        set: () => Promise.resolve(),
        onChanged: noopEvent,
      },
      session: {
        get: (key: string) => pick(session, key),
        set: () => Promise.resolve(),
        remove: () => Promise.resolve(),
      },
    },
    permissions: {
      // Completions are allowed; no assistant site is, so the privacy shot asks.
      contains: ({ origins }: { origins: string[] }) =>
        Promise.resolve(origins.every((o) => o.includes("suggestqueries"))),
      request: () => Promise.resolve(false),
      remove: () => Promise.resolve(true),
      onAdded: noopEvent,
      onRemoved: noopEvent,
    },
    tabs: { query: () => Promise.resolve([{ id: 1 }]) },
    action: { setBadgeText: () => Promise.resolve() },
  },
});

const { createApp } = await import("vue");
const { default: Shots } = await import("./Shots.vue");
createApp(Shots, { shot }).mount("#app");
