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
import { askedOnce, completionsActive, completionsEnabled, defaultAssistant } from "./settings";
import { openTab } from "./tabs";
import { clearUnsent, loadUnsent } from "./unsent";
import { useOmniboxDemo } from "./typewriter";
import AddressBar from "@/components/AddressBar.vue";
import AssistantIcon from "@/components/AssistantIcon.vue";
import OmniboxDemo from "@/components/OmniboxDemo.vue";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { RadioGroupItem } from "reka-ui";
import { CheckIcon } from "@lucide/vue";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";

const selectedAssistant = ref(ASSISTANTS[0].id);
const completions = ref(false);
const hasAssistantAccess = ref(true);
const declined = ref(false);
/**
 * Nothing renders until storage and permissions load, so no control shows its default
 * first and then jumps (the completions switch animating on, the radio moving).
 */
const loaded = ref(false);

const assistant = computed(() => getAssistant(selectedAssistant.value));

/** Example questions for the address bar demo: one for the default, one mentioning another. */
const demoExamples = computed(() => {
  const other = ASSISTANTS.find((a) => a.id !== selectedAssistant.value)!;
  return [
    "how do I center a div",
    `@${other.aliases[0]} explain closures like I'm five`,
    "what's a good name for a cat",
  ];
});
const demo = useOmniboxDemo(demoExamples);
/** The demo shows until the first question goes through `hey`. */
const showDemo = ref(false);

/** Flashes the hint, for anyone who tried typing into the demo. */
const nudged = ref(false);
function nudge() {
  nudged.value = true;
  setTimeout(() => (nudged.value = false), 150);
}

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
  let asked: boolean;
  [request.value, selectedAssistant.value, asked] = await Promise.all([
    loadAccessRequest(),
    defaultAssistant.get(),
    askedOnce.get(),
    loadUnsentForTab(),
  ]);
  showDemo.value = !asked;
  await refresh();
  loaded.value = true;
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
function onAssistantChange(id: string) {
  selectedAssistant.value = id;
  declined.value = false;
  defaultAssistant.set(id);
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
function onCompletionsChange(enabled: boolean) {
  completions.value = enabled;
  completionsEnabled.set(enabled);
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
  <!-- Chrome caps popups at 600px tall; past that, scroll here rather than with Chrome's bar. -->
  <ScrollArea class="[&>[data-slot=scroll-area-viewport]]:max-h-[600px]">
    <main v-if="loaded" class="flex w-80 flex-col gap-5 p-4">
      <!-- A question from the address bar, waiting for access: nothing else matters right now. -->
      <section v-if="request" class="flex flex-col gap-3">
        <AddressBar :question="request.question" />
        <h1 class="mt-1 text-[0.9375rem] leading-snug font-semibold text-balance">
          Allow Heya to type into {{ promptAssistant.name }}?
        </h1>
        <p class="text-[0.8125rem] leading-relaxed text-muted-foreground">
          {{ promptAssistant.name }} can't receive questions from a link, so Heya types them in for
          you, only in tabs it opens for your questions. Chrome will ask you once.
        </p>
        <div class="flex gap-2">
          <Button size="sm" @click="allow(promptAssistant)">Allow and ask</Button>
          <Button size="sm" variant="ghost" @click="openWithoutAccess">Copy and open</Button>
        </div>
        <p v-if="declined" role="status" class="text-[0.8125rem] leading-relaxed text-destructive">
          Without access, Heya can't type into {{ promptAssistant.name }}.
        </p>
      </section>

      <template v-else>
        <section v-if="unsent" class="flex flex-col gap-3 border-b pb-5">
          <h1 class="text-[0.9375rem] leading-snug font-semibold">
            Heya couldn't ask {{ getAssistant(unsent.assistantId).name }}
          </h1>
          <p class="text-[0.8125rem] leading-relaxed text-muted-foreground">
            {{ getAssistant(unsent.assistantId).name }} wasn't ready for your question, maybe because
            it asked you to sign in first.
          </p>
          <AddressBar :question="unsent.question" />
          <div class="flex gap-2">
            <Button size="sm" @click="copyUnsent">Copy question</Button>
            <Button size="sm" variant="ghost" @click="dismissUnsent">Dismiss</Button>
          </div>
        </section>

        <header v-else class="flex flex-col gap-2">
          <!-- A demo, not an input: a click points back at the real address bar. -->
          <OmniboxDemo
            v-if="showDemo"
            :state="demo"
            :default-name="assistant.name"
            @click="nudge"
          />
          <p
            class="rounded-md px-1 text-xs leading-relaxed text-muted-foreground transition-colors"
            :class="nudged ? 'bg-highlight duration-0' : 'duration-700'"
          >
            Type <strong class="font-semibold text-foreground">hey</strong> in the address bar, press
            <kbd
              class="rounded border border-b-2 px-1 py-px font-sans text-[0.6875rem] font-medium text-foreground"
              >Space</kbd
            ><template v-if="showDemo">, and ask away.</template
            ><template v-else>.</template>
          </p>
        </header>

        <section class="flex flex-col gap-2">
          <h2 id="assistant-heading" class="px-1 text-[0.8125rem] font-semibold">
            Default assistant
          </h2>
          <RadioGroup
            :model-value="selectedAssistant"
            aria-labelledby="assistant-heading"
            class="gap-px"
            @update:model-value="(id) => onAssistantChange(String(id))"
          >
            <!-- Each row is the radio itself: the logo stands in for the dot. -->
            <RadioGroupItem
              v-for="p in ASSISTANTS"
              :key="p.id"
              :value="p.id"
              class="group flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-1.5 text-left text-muted-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:bg-muted data-[state=checked]:text-foreground"
            >
              <AssistantIcon :id="p.id" :color="p.id === selectedAssistant" />
              <span class="flex-1 text-sm text-foreground group-data-[state=checked]:font-semibold">{{
                p.name
              }}</span>
              <!-- The default needs no @mention, so its aliases give way to a check. -->
              <CheckIcon v-if="p.id === selectedAssistant" class="size-4" />
              <span v-else class="text-xs">{{ p.aliases.map((a) => `@${a}`).join(" · ") }}</span>
            </RadioGroupItem>
          </RadioGroup>

          <div
            v-if="!hasAssistantAccess"
            class="mt-1 flex flex-col gap-2.5 rounded-lg border border-dashed p-3"
          >
            <p class="text-[0.8125rem] leading-relaxed text-muted-foreground">
              Heya types questions into
              <span class="font-semibold text-foreground">{{ assistant.name }}</span> for you, only in
              tabs it opens for them. Chrome will ask you once.
            </p>
            <Button size="sm" class="self-start" @click="allow(assistant)">
              Allow typing into {{ assistant.name }}
            </Button>
            <p v-if="declined" role="status" class="text-[0.8125rem] leading-relaxed text-destructive">
              Without access, Heya will ask again the first time you ask {{ assistant.name }}
              something.
            </p>
          </div>
        </section>

        <section class="flex flex-col gap-1.5 border-t pt-4">
          <div class="flex items-center justify-between gap-3 px-1">
            <Label for="completions" class="text-[0.8125rem] font-semibold">
              Suggest completions while typing
            </Label>
            <Switch
              id="completions"
              :model-value="completions"
              @update:model-value="onCompletionsChange"
            />
          </div>
          <p class="px-1 text-xs leading-relaxed text-muted-foreground">
            Finishes your question as you type, with suggestions from Google Search.
          </p>
        </section>
      </template>
    </main>
  </ScrollArea>
</template>
