<script setup lang="ts">
import { Search } from "@lucide/vue";

/**
 * Chrome's address bar dropdown in Heya's keyword mode, with as many suggestion rows
 * as the shot needs. Omnibox.vue draws the popup's one-row version; this one is only
 * for the store images. The rows say what background.ts and suggestions.ts send.
 */
export type Segment = { text: string; match?: boolean; dim?: boolean };

defineProps<{
  /** What's typed after the keyword. */
  text: string;
  /** Who the default suggestion asks. */
  askName: string;
  /** Suggestions under the default one, as description segments. */
  rows?: Segment[][];
}>();
</script>

<template>
  <div class="omnibox cursor-default overflow-hidden rounded-[22px] pb-2 text-[15px] select-none">
    <div class="flex h-12 items-center gap-3 px-4.5">
      <svg viewBox="0 0 128 128" class="size-4.5 shrink-0">
        <rect y="10" width="128" height="118" rx="28" fill="var(--omni-logo)" />
        <rect y="10" width="128" height="118" rx="28" fill="#000" fill-opacity="0.28" />
        <rect width="128" height="118" rx="28" fill="var(--omni-logo)" />
        <path
          d="M33 48v21h62V48"
          fill="none"
          stroke="var(--omni-logo-glyph)"
          stroke-width="14"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span class="shrink-0 text-(--omni-keyword)">Hey</span>
      <span class="-mx-1 h-5 w-px shrink-0 bg-(--omni-divider)" />
      <span class="flex min-w-0 items-center">
        <span class="whitespace-pre">{{ text }}</span>
        <span class="h-5 w-px shrink-0 bg-(--omni-fg)" />
      </span>
    </div>

    <div class="relative flex h-11 items-center gap-3.5 bg-(--omni-selected) pr-2 pl-4.5">
      <span class="absolute inset-y-0 left-0 w-1 rounded-r-full bg-(--omni-accent)" />
      <Search class="size-4 shrink-0 text-(--omni-icon)" :stroke-width="2.25" />
      <p class="min-w-0 flex-1 truncate">
        Ask <span class="font-semibold">{{ askName }}</span><span class="text-(--omni-muted)"
          ><span class="mx-1.5">-</span>Hey</span
        >
      </p>
    </div>

    <div v-for="(row, i) in rows" :key="i" class="flex h-11 items-center gap-3.5 pr-2 pl-4.5">
      <Search class="size-4 shrink-0 text-(--omni-icon)" :stroke-width="2.25" />
      <p class="min-w-0 flex-1 truncate whitespace-pre">
        <span
          v-for="(s, j) in row"
          :key="j"
          :class="{ 'font-semibold': s.match, 'text-(--omni-muted)': s.dim }"
          >{{ s.text }}</span
        >
      </p>
    </div>
  </div>
</template>

<style scoped>
/* Chrome's own omnibox colors, as in Omnibox.vue (light theme). */
.omnibox {
  --omni-bg: #ffffff;
  --omni-fg: #1f1f1f;
  --omni-muted: #474747;
  --omni-icon: #474747;
  --omni-keyword: #0b57d0;
  --omni-divider: #a8c7fa;
  --omni-selected: #ececec;
  --omni-accent: #0b57d0;
  --omni-logo: #757575;
  --omni-logo-glyph: #ffffff;

  font-family:
    system-ui,
    -apple-system,
    "Segoe UI",
    sans-serif;
  background: var(--omni-bg);
  color: var(--omni-fg);
  box-shadow:
    0 6px 24px rgb(0 0 0 / 0.14),
    0 1px 3px rgb(0 0 0 / 0.08);
}
</style>
