<script setup lang="ts">
import { ScrollArea } from "@/components/ui/scroll-area";

/**
 * Chrome's address bar in keyword mode, as you'd see it after typing `hey` and Space.
 * Shows either a question that was typed into it, or a placeholder with a caret.
 */
defineProps<{
  /** A question typed into the bar. */
  question?: string;
  /** Shown in place of a question, with a blinking caret. */
  placeholder?: string;
}>();
</script>

<template>
  <div
    class="flex cursor-default items-start gap-2.5 rounded-[1.375rem] bg-muted py-1.5 pr-4 pl-1.5 text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
  >
    <span
      class="shrink-0 rounded-full bg-highlight px-2.5 py-1 text-[0.8125rem] leading-5 font-semibold tracking-tight text-highlight-foreground"
      >hey</span
    >
    <ScrollArea
      v-if="question"
      class="min-w-0 flex-1 [&>[data-slot=scroll-area-viewport]]:max-h-32"
    >
      <p class="py-1 pr-2 text-sm leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap">
        {{ question }}
      </p>
    </ScrollArea>
    <p v-else class="flex min-w-0 flex-1 items-center py-1 text-sm leading-5" aria-hidden="true">
      <span class="caret -ml-px h-4 w-px bg-foreground" />
      <span class="truncate pl-0.5 text-muted-foreground">{{ placeholder }}</span>
    </p>
  </div>
</template>
