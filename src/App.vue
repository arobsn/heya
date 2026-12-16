<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { ASSISTANTS, getAssistant, type Assistant } from "./assistants";
import {
  assistantOrigins,
  clearAccessRequest,
  type PendingQuestion,
  COMPLETIONS_ORIGINS,
  hasAccess,
  loadAccessRequest,
  requestAccess,
  type AccessRequest,
} from "./permissions";
import { completionsActive, completionsEnabled, defaultAssistant } from "./settings";
import { openTab } from "./tabs";
import { clearUnsent, loadUnsent } from "./unsent";

const selectedAssistant = ref(ASSISTANTS[0].id);
const completions = ref(false);
const hasAssistantAccess = ref(true);
const declined = ref(false);

const assistant = computed(() => getAssistant(selectedAssistant.value));

/** A question from the address bar that's waiting for site access. */
const request = ref<AccessRequest>();
/** The assistant the access prompt is about: the waiting question's, or the selected one. */
const promptAssistant = computed(() =>
  request.value ? getAssistant(request.value.assistantId) : assistant.value,
);

/** A question Heya couldn't type into the assistant open in the current tab. */
const unsent = ref<PendingQuestion>();
let tabId: number | undefined;

async function loadUnsentForTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id;
  if (tabId !== undefined) unsent.value = await loadUnsent(tabId);
}

async function copyUnsent() {
  await navigator.clipboard.writeText(unsent.value!.question);
  await dismissUnsent();
  window.close();
}

async function dismissUnsent() {
  unsent.value = undefined;
  await clearUnsent(tabId!);
}

async function refreshAssistantAccess() {
  hasAssistantAccess.value = await hasAccess(assistantOrigins(assistant.value));
}

async function refresh() {
  [, completions.value] = await Promise.all([refreshAssistantAccess(), completionsActive()]);
}

onMounted(async () => {
  [request.value, selectedAssistant.value] = await Promise.all([
    loadAccessRequest(),
    defaultAssistant.get(),
    loadUnsentForTab(),
  ]);
  await refresh();
  chrome.permissions.onAdded.addListener(refresh);
  chrome.permissions.onRemoved.addListener(refresh);
});

onUnmounted(() => {
  chrome.permissions.onAdded.removeListener(refresh);
  chrome.permissions.onRemoved.removeListener(refresh);
});

// Permission requests must start straight from the click, before any await.
// Chrome may also close the popup while its prompt is up, so nothing here
// relies on code running after the request resolves: a waiting question is
// asked by the background worker once access is added.

/** Asks Chrome for access to `target`'s site; closes the popup once granted. */
function allow(target: Assistant) {
  declined.value = false;
  requestAccess(assistantOrigins(target)).then((granted) => {
    if (granted) window.close();
    else declined.value = true;
  });
}

// Access is asked for from the explanation shown below the select, not here,
// so Chrome's prompt never comes out of nowhere.
function onAssistantChange() {
  declined.value = false;
  defaultAssistant.set(selectedAssistant.value);
  refreshAssistantAccess();
}

async function openWithoutAccess() {
  const { question, disposition } = request.value!;
  const { delivery } = promptAssistant.value;
  if (delivery.kind !== "inject") return;

  await clearAccessRequest();
  await navigator.clipboard.writeText(question);
  await openTab(delivery.url, disposition);
  window.close();
}

// Granting access fires `permissions.onAdded`, which refreshes the checkbox.
function onCompletionsChange() {
  completionsEnabled.set(completions.value);
  if (completions.value) {
    requestAccess(COMPLETIONS_ORIGINS).then((granted) => {
      if (!granted) completions.value = false;
    });
  } else {
    chrome.permissions.remove({ origins: COMPLETIONS_ORIGINS });
  }
}
</script>

<template>
  <main>
    <section v-if="unsent && !request" class="access">
      <h1>Heya couldn't ask {{ getAssistant(unsent.assistantId).name }}</h1>
      <p>
        {{ getAssistant(unsent.assistantId).name }} wasn't ready for your question, maybe because
        it asked you to sign in first.
      </p>
      <blockquote>{{ unsent.question }}</blockquote>
      <div class="actions">
        <button class="primary" @click="copyUnsent">Copy question</button>
        <button @click="dismissUnsent">Dismiss</button>
      </div>
    </section>
    <div v-if="!request" class="field">
      <label for="assistant">Default assistant</label>
      <select id="assistant" v-model="selectedAssistant" @change="onAssistantChange">
        <option v-for="p in ASSISTANTS" :key="p.id" :value="p.id">
          {{ p.name }}
        </option>
      </select>
    </div>
    <section v-if="request || !hasAssistantAccess" class="access">
      <h1>Allow Heya to type into {{ promptAssistant.name }}?</h1>
      <p>
        {{ promptAssistant.name }} can't receive questions from a link, so Heya types them in for
        you, only in tabs it opens for your questions. Chrome will ask you once.
      </p>
      <blockquote v-if="request">{{ request.question }}</blockquote>
      <div class="actions">
        <button class="primary" @click="allow(promptAssistant)">
          {{ request ? "Allow and ask" : "Allow" }}
        </button>
        <button v-if="request" @click="openWithoutAccess">Copy and open</button>
      </div>
      <p v-if="declined" role="status">
        <template v-if="request">
          Without access, Heya can't type into {{ promptAssistant.name }}.
        </template>
        <template v-else>
          Without access, Heya will ask again the first time you ask {{ promptAssistant.name }}
          something.
        </template>
      </p>
    </section>
    <template v-if="!request">
      <label class="field">
        <input type="checkbox" v-model="completions" @change="onCompletionsChange" />
        Suggest completions while typing
      </label>
      <p v-if="!completions" class="hint">
        Sends what you type to Google's suggestion service. Chrome will ask for access to it.
      </p>
    </template>
  </main>
</template>
