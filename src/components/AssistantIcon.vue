<script setup lang="ts">
import { computed } from "vue";

// Logos are bundled, not fetched: the popup's CSP blocks remote images, and fetching
// one would tell a third party each time the popup opens. They live here rather than
// on `Assistant` so the background worker doesn't carry them.
// Sources: Lobe Icons (MIT); Lumo traced from its favicon.
const icons = import.meta.glob<string>("@/assets/assistants/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

const props = defineProps<{ id: string; color?: boolean }>();

const path = (name: string) => `/src/assets/assistants/${name}.svg`;
/** The brand-colour logo when asked for and there is one; ChatGPT and Grok are monochrome anyway. */
const svg = computed(() => (props.color && icons[path(`${props.id}-color`)]) || icons[path(props.id)]);
</script>

<template>
  <!-- Monochrome logos draw in currentColor, so they follow the row's text colour. -->
  <span
    aria-hidden="true"
    class="inline-flex size-4 shrink-0 [&>svg]:size-full"
    v-html="svg"
  />
</template>
