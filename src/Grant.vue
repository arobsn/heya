<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getAssistant, type Assistant } from "./assistants";
import {
  assistantOrigins,
  clearPendingQuestion,
  loadPendingQuestion,
  requestAccess,
  type AskMessage,
  type PendingQuestion,
} from "./permissions";
import AddressBar from "@/components/AddressBar.vue";
import { Button } from "@/components/ui/button";

/**
 * Shown when a question goes to an assistant Heya isn't allowed to type into
 * yet. Site access can only be requested from a click, so this page asks for
 * it, then hands the question back to the background worker in this same tab.
 */
const id = location.hash.slice(1);
const loaded = ref(false);
const pending = ref<PendingQuestion>();
const assistant = ref<Assistant>();
const host = ref("");
const status = ref("");

onMounted(async () => {
  pending.value = await loadPendingQuestion(id);
  if (pending.value) {
    const target = getAssistant(pending.value.assistantId);
    if (target.delivery.kind === "inject") {
      assistant.value = target;
      host.value = new URL(target.delivery.url).hostname;
    }
  }
  loaded.value = true;
});

async function allow() {
  const target = assistant.value!;
  // The request must come straight from the click, before any other await.
  const granted = await requestAccess(assistantOrigins(target));
  if (!granted) {
    status.value = `Without access, Heya can't type into ${target.name}.`;
    return;
  }

  await clearPendingQuestion(id);
  const message: AskMessage = { type: "ask", ...pending.value! };
  await chrome.runtime.sendMessage(message);
}

async function copyAndOpen() {
  const { delivery } = assistant.value!;
  if (delivery.kind !== "inject") return;
  await clearPendingQuestion(id);
  await navigator.clipboard.writeText(pending.value!.question);
  location.replace(delivery.url);
}
</script>

<template>
  <main v-if="loaded" class="mx-auto flex min-h-screen max-w-[30rem] flex-col justify-center px-6 py-16">
    <template v-if="pending && assistant">
      <AddressBar :question="pending.question" class="mb-8" />
      <h1 class="mb-3 text-2xl leading-tight font-semibold tracking-tight text-balance">
        Allow Heya to type into {{ assistant.name }}?
      </h1>
      <p class="mb-7 leading-relaxed text-muted-foreground">
        {{ assistant.name }} can't receive questions from a link, so Heya types them into
        {{ host }} for you. It only does this in tabs it opens for your questions. You'll only be
        asked once.
      </p>
      <div class="flex flex-wrap gap-2">
        <Button @click="allow">Allow and ask {{ assistant.name }}</Button>
        <Button variant="ghost" @click="copyAndOpen">
          Copy question and open {{ assistant.name }}
        </Button>
      </div>
      <p role="status" class="mt-4 min-h-6 text-sm text-destructive">{{ status }}</p>
    </template>
    <template v-else-if="!pending">
      <AddressBar placeholder="" class="mb-8" />
      <h1 class="mb-3 text-2xl leading-tight font-semibold tracking-tight">Nothing to ask</h1>
      <p class="leading-relaxed text-muted-foreground">
        This question was already sent, or it expired when the browser restarted.
      </p>
    </template>
  </main>
</template>
