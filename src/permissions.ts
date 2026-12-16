import type { Assistant } from "./assistants";
import type { Disposition } from "./tabs";

/**
 * Site access is requested at runtime (`optional_host_permissions`), so adding
 * an assistant never disables the extension on update. Every origin used here
 * must also be listed in the manifest's `optional_host_permissions`.
 */
export const COMPLETIONS_ORIGINS = ["https://suggestqueries.google.com/*"];

/** Sites Heya needs access to before it can type into this assistant's page. */
export function assistantOrigins(assistant: Assistant): string[] {
  const { delivery } = assistant;
  return delivery.kind === "inject" ? [`${new URL(delivery.url).origin}/*`] : [];
}

/** Why Heya asks for access to `assistant`'s site: the same words wherever it asks. */
export function accessExplanation(assistant: Assistant): string {
  const { delivery } = assistant;
  const site = delivery.kind === "inject" ? new URL(delivery.url).hostname : assistant.name;
  return (
    `${assistant.name} can't receive questions from a link, so Heya types them into ${site} ` +
    "for you. It only does this in tabs it opens for your questions."
  );
}

export function hasAccess(origins: string[]): Promise<boolean> {
  return origins.length === 0 ? Promise.resolve(true) : chrome.permissions.contains({ origins });
}

/** Must be called from a user gesture (a click), before awaiting anything else. */
export function requestAccess(origins: string[]): Promise<boolean> {
  return chrome.permissions.request({ origins });
}

async function getSession<T>(key: string): Promise<T | undefined> {
  return (await chrome.storage.session.get(key))[key] as T | undefined;
}

/** A question waiting on the grant page, in `chrome.storage.session` under `pending:<id>`. */
export interface PendingQuestion {
  assistantId: string;
  question: string;
}

const pendingKey = (id: string) => `pending:${id}`;

export function savePendingQuestion(id: string, pending: PendingQuestion) {
  return chrome.storage.session.set({ [pendingKey(id)]: pending });
}

export function loadPendingQuestion(id: string) {
  return getSession<PendingQuestion>(pendingKey(id));
}

export function clearPendingQuestion(id: string) {
  return chrome.storage.session.remove(pendingKey(id));
}

/** Sent by the grant page once access is allowed, to ask in that same tab. */
export interface AskMessage extends PendingQuestion {
  type: "ask";
}

/**
 * A question from the address bar waiting for the popup to get site access.
 * Once access is granted, the background worker asks it (it listens for
 * `chrome.permissions.onAdded`, since Chrome may close the popup while its
 * permission prompt is up).
 */
export interface AccessRequest extends PendingQuestion {
  disposition: Disposition;
  createdAt: number;
}

const ACCESS_REQUEST_KEY = "accessRequest";
const ACCESS_REQUEST_TTL_MS = 2 * 60_000;

export function saveAccessRequest(request: AccessRequest) {
  return chrome.storage.session.set({ [ACCESS_REQUEST_KEY]: request });
}

export function clearAccessRequest() {
  return chrome.storage.session.remove(ACCESS_REQUEST_KEY);
}

/** The waiting question, unless it's too old to still be wanted. */
export async function loadAccessRequest(): Promise<AccessRequest | undefined> {
  const request = await getSession<AccessRequest>(ACCESS_REQUEST_KEY);
  if (request && Date.now() - request.createdAt < ACCESS_REQUEST_TTL_MS) return request;

  if (request) await clearAccessRequest();
  return undefined;
}
