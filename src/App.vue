<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { ASSISTANTS, getAssistant, type Assistant } from "./assistants";
import {
  assistantOrigins,
  clearAccessRequest,
  COMPLETIONS_ORIGINS,
  hasAccess,
  loadAccessRequest,
  requestAccess,
  type AccessRequest,
} from "./permissions";
import { completionsEnabled, defaultAssistant } from "./settings";
import { openTab } from "./tabs";

const selectedAssistant = ref(ASSISTANTS[0].id);
const completions = ref(false);
const hasAssistantAccess = ref(true);
const declined = ref(false);

const assistant = computed(() => getAssistant(selectedAssistant.value));

/** A question from the address bar that's waiting for site access. */
const request = ref<AccessRequest>();
const requestAssistant = computed(() => request.value && getAssistant(request.value.assistantId));
const hasFallbackUrl = computed(() => {
  const delivery = requestAssistant.value?.delivery;
  return delivery?.kind === "inject" && !!delivery.fallbackUrl;
});

async function refresh() {
  hasAssistantAccess.value = await hasAccess(assistantOrigins(assistant.value));
  completions.value =
    (await completionsEnabled.get()) && (await hasAccess(COMPLETIONS_ORIGINS));
}

onMounted(async () => {
  request.value = await loadAccessRequest();
  selectedAssistant.value = await defaultAssistant.get();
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
async function onAssistantChange() {
  declined.value = false;
  await defaultAssistant.set(selectedAssistant.value);
  await refresh();
}

async function openWithoutAccess() {
  const { question, disposition } = request.value!;
  const { delivery } = requestAssistant.value!;
  if (delivery.kind !== "inject") return;

  await clearAccessRequest();
  if (delivery.fallbackUrl) {
    await openTab(delivery.fallbackUrl(question), disposition);
  } else {
    await navigator.clipboard.writeText(question);
    await openTab(delivery.url, disposition);
  }
  window.close();
}

function onCompletionsChange() {
  completionsEnabled.set(completions.value);
  if (completions.value) {
    requestAccess(COMPLETIONS_ORIGINS).then(refresh);
  } else {
    chrome.permissions.remove({ origins: COMPLETIONS_ORIGINS });
  }
}
</script>

<template>
  <main v-if="request && requestAssistant">
    <section class="access">
      <h1>Allow Heya to type into {{ requestAssistant.name }}?</h1>
      <p>
        {{ requestAssistant.name }} can't receive questions from a link, so Heya types them in for
        you, only in tabs it opens for your questions. Chrome will ask you once.
      </p>
      <blockquote>{{ request.question }}</blockquote>
      <div class="actions">
        <button class="primary" @click="allow(requestAssistant)">Allow and ask</button>
        <button @click="openWithoutAccess">
          {{ hasFallbackUrl ? "Use a link instead" : "Copy and open" }}
        </button>
      </div>
      <p v-if="declined" role="status">
        Without access, Heya can't type into {{ requestAssistant.name }}.
      </p>
    </section>
  </main>
  <main v-else>
    <div class="field">
      <label for="assistant">Default assistant</label>
      <select id="assistant" v-model="selectedAssistant" @change="onAssistantChange">
        <option v-for="p in ASSISTANTS" :key="p.id" :value="p.id">
          {{ p.name }}
        </option>
      </select>
    </div>
    <section v-if="!hasAssistantAccess" class="access">
      <h1>Allow Heya to type into {{ assistant.name }}?</h1>
      <p>
        {{ assistant.name }} can't receive questions from a link, so Heya types them in for you,
        only in tabs it opens for your questions. Chrome will ask you once.
      </p>
      <div class="actions">
        <button class="primary" @click="allow(assistant)">Allow</button>
      </div>
      <p v-if="declined" role="status">
        Without access, Heya will ask again the first time you ask {{ assistant.name }} something.
      </p>
    </section>
    <label class="field">
      <input type="checkbox" v-model="completions" @change="onCompletionsChange" />
      Suggest completions while typing
    </label>
    <p v-if="!completions" class="hint">
      Sends what you type to Google's suggestion service. Chrome will ask for access to it.
    </p>
  </main>
</template>
