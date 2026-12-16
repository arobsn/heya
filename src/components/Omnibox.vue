<script setup lang="ts">
import { Search } from "@lucide/vue";
import { computed } from "vue";
import { parseMention } from "@/assistants";
import type { OmniboxDemoState } from "@/typewriter";

/**
 * Chrome's address bar dropdown, drawn as close to the real one as fits the popup:
 * `hey` typed as a search with the "Hey" chip offered, or Heya's keyword mode with
 * the question and the "Ask <assistant>" suggestion. A picture, not an input: the
 * first-run demo animates `state`, other screens pass a still one.
 */
const props = withDefaults(
  defineProps<{
    state: OmniboxDemoState;
    /** Who gets asked when the question mentions no one. */
    defaultName: string;
    /** Shows the suggestion under the input; off for a bar with nothing to ask. */
    suggestion?: boolean;
    /**
     * A question already asked, not one being typed: it reads from its start, cut off
     * at the end, with no caret and no fade, so it's easy to recognise.
     */
    still?: boolean;
  }>(),
  { suggestion: true, still: false },
);

/** Whom the question goes to, as the real suggestion says it. */
const askName = computed(() => parseMention(props.state.text)?.assistant.name ?? props.defaultName);
</script>

<template>
  <!--
    The dropdown fades out at the bottom, as if it went on. The mask sits on a padded
    wrapper so the shadow on the sides and top isn't clipped with it.
  -->
  <div
    class="-mx-4 -mt-3 px-4 pt-4"
    :class="{ '[mask-image:linear-gradient(to_bottom,black_45%,transparent_95%)]': !still }"
    aria-hidden="true"
  >
    <div class="omnibox cursor-default overflow-hidden rounded-2xl pb-2 text-sm select-none">
      <!-- The input row -->
      <div class="flex h-11 items-center gap-3 pr-4 pl-4">
        <template v-if="state.mode === 'search'">
          <Search class="size-4 shrink-0 text-(--omni-icon)" :stroke-width="2.25" />
          <!-- Like the real bar, a long question scrolls so its end and the caret stay in view -->
          <span class="flex min-w-0 items-center justify-end overflow-hidden">
            <span class="shrink-0 whitespace-pre">{{ state.text }}</span>
            <span class="h-4.5 w-px shrink-0 bg-(--omni-fg)" :class="{ caret: state.idle }" />
          </span>
        </template>
        <template v-else>
          <!-- Material's "extension" icon, which Chrome shows for extension keywords -->
          <svg viewBox="0 0 24 24" class="size-4 shrink-0 fill-current text-(--omni-ext-icon)">
            <path
              d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z"
            />
          </svg>
          <span class="shrink-0 text-(--omni-keyword)">Hey</span>
          <span class="-mx-1 h-4.5 w-px shrink-0 bg-(--omni-divider)" />
          <span v-if="still && state.text" class="min-w-0 truncate">{{ state.text }}</span>
          <!-- Like the real bar, a long question scrolls so its end and the caret stay in view -->
          <span v-else class="flex min-w-0 items-center justify-end overflow-hidden">
            <span class="shrink-0 whitespace-pre">{{ state.text }}</span>
            <span class="h-4.5 w-px shrink-0 bg-(--omni-fg)" :class="{ caret: state.idle }" />
          </span>
        </template>
      </div>

      <!-- The selected suggestion, with Chrome's blue bar at its edge -->
      <div
        v-if="suggestion"
        class="relative flex h-10 items-center gap-3 bg-(--omni-selected) pr-2 pl-4"
      >
        <span class="absolute inset-y-0 left-0 w-1 rounded-r-full bg-(--omni-accent)" />
        <Search class="size-3.5 shrink-0 text-(--omni-icon)" :stroke-width="2.25" />
        <p v-if="state.mode === 'search'" class="min-w-0 flex-1 truncate">
          {{ state.text || " "
          }}<span v-if="state.text" class="text-(--omni-muted)"
            ><span class="mx-1.5">-</span>Google Search</span
          >
        </p>
        <p v-else class="min-w-0 flex-1 truncate">
          Ask <span class="font-semibold">{{ askName }}</span><span class="text-(--omni-muted)"
            ><span class="mx-1.5">-</span>Hey</span
          >
        </p>
        <!-- Chrome's "search with" chip, offered once the keyword is typed -->
        <span
          v-if="state.mode === 'search' && state.text === 'hey'"
          class="flex shrink-0 items-center gap-1.5 rounded-lg border border-(--omni-chip-border) bg-(--omni-chip) px-2 py-0.5"
        >
          <Search class="size-3.5 text-(--omni-accent)" :stroke-width="2.25" />
          Hey
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Chrome's own omnibox colors, so it reads as the browser rather than the popup. */
.omnibox {
  --omni-bg: #ffffff;
  --omni-fg: #1f1f1f;
  --omni-muted: #474747;
  --omni-icon: #474747;
  --omni-ext-icon: #5f6368;
  --omni-keyword: #0b57d0;
  --omni-divider: #a8c7fa;
  --omni-selected: #ececec;
  --omni-accent: #0b57d0;
  --omni-chip: #f8fafd;
  --omni-chip-border: #a8c7fa;

  font-family:
    system-ui,
    -apple-system,
    "Segoe UI",
    sans-serif;
  font-feature-settings: normal;
  background: var(--omni-bg);
  color: var(--omni-fg);
  /* Chrome's dropdown has no outline, just a soft, wide shadow. */
  box-shadow:
    0 4px 16px rgb(0 0 0 / 0.08),
    0 1px 3px rgb(0 0 0 / 0.06);
}

@media (prefers-color-scheme: dark) {
  .omnibox {
    --omni-bg: #282a2c;
    --omni-fg: #e3e3e3;
    --omni-muted: #c4c7c5;
    --omni-icon: #c4c7c5;
    --omni-ext-icon: #9aa0a6;
    --omni-keyword: #a8c7fa;
    --omni-divider: #4a6896;
    --omni-selected: #37393b;
    --omni-accent: #a8c7fa;
    --omni-chip: #282a2c;
    --omni-chip-border: #7cacf8;

    box-shadow:
      0 4px 16px rgb(0 0 0 / 0.3),
      0 1px 3px rgb(0 0 0 / 0.2);
  }
}
</style>
