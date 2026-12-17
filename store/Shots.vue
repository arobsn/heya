<script setup lang="ts">
import { ArrowLeft, ArrowRight, Puzzle, RotateCw, Star } from "@lucide/vue";
import { computed } from "vue";
import App from "@/App.vue";
import { mentionSuggestions } from "@/suggestions";
import Dropdown, { type Segment } from "./Dropdown.vue";

const props = defineProps<{ shot: string }>();

/** Turns the omnibox's `<match>`/`<dim>` markup into segments, as Chrome renders it. */
function segments(description: string): Segment[] {
  const out: Segment[] = [];
  const re = /<(match|dim)>(.*?)<\/\1>|([^<]+)/g;
  for (const m of description.matchAll(re)) {
    if (m[3]) out.push({ text: m[3] });
    else out.push({ text: m[2], match: m[1] === "match", dim: m[1] === "dim" });
  }
  return out;
}

const COMPLETION_PREFIX = "how do i center a";
const COMPLETIONS = [
  "how do i center a div",
  "how do i center a div in css",
  "how do i center a div vertically",
  "how do i center a table in word",
];

interface Screenshot {
  title: string;
  subtitle: string;
  text?: string;
  ask?: string;
  rows?: Segment[][];
  popup?: boolean;
}

const SCREENSHOTS: Record<string, Screenshot> = {
  hero: {
    title: "Ask AI from your address bar",
    subtitle: "Type hey, press Space, and ask away.",
    text: "how do I center a div",
    ask: "ChatGPT",
  },
  mentions: {
    title: "@mention any assistant",
    subtitle: "ChatGPT, Claude, Gemini, Grok, Perplexity, Google AI Mode and Lumo.",
    text: "@g",
    ask: "ChatGPT",
    rows: mentionSuggestions("@g").map((s) => segments(s.description)),
  },
  completions: {
    title: "Finish questions as you type",
    subtitle: "Optional completions from Google Search.",
    text: COMPLETION_PREFIX,
    ask: "ChatGPT",
    rows: COMPLETIONS.map((c) => [
      { text: COMPLETION_PREFIX, match: true },
      { text: c.slice(COMPLETION_PREFIX.length) },
    ]),
  },
  popup: {
    title: "Pick your default assistant",
    subtitle: "Mention any other one, just for a question.",
    popup: true,
  },
  privacy: {
    title: "Private by design",
    subtitle: "No backend, no tracking. Site access is asked for one site at a time.",
    popup: true,
  },
};

const screenshot = computed(() => SCREENSHOTS[props.shot]);
</script>

<template>
  <!-- Screenshots: 1280×800, full bleed -->
  <div
    v-if="screenshot"
    data-shot
    class="stage relative h-[800px] w-[1280px] overflow-hidden"
    :class="[screenshot.popup && 'stage-popup', `stage-${shot}`]"
  >
    <div class="headline absolute top-16 left-20 text-white">
      <h1 class="text-[56px] leading-[1.1] font-semibold tracking-[-0.02em]">
        {{ screenshot.title }}
      </h1>
      <p class="mt-3 text-[24px] leading-snug text-white/80">{{ screenshot.subtitle }}</p>
    </div>

    <!-- The browser, bleeding off the edges -->
    <div class="browser absolute">
      <div class="flex h-11 items-end gap-2 bg-[#dde3ea] px-3 pt-2">
        <div
          class="flex h-9 w-60 items-center gap-2.5 rounded-t-[10px] bg-white px-3.5 text-[13px] text-[#1f1f1f]"
        >
          <span class="size-4 rounded-full bg-[#c7cdd6]" />
          New Tab
        </div>
      </div>
      <div class="flex h-14 items-center gap-2 bg-white px-3 text-[#474747]">
        <ArrowLeft class="mx-1.5 size-5" />
        <ArrowRight class="mx-1.5 size-5 opacity-40" />
        <RotateCw class="mx-1.5 size-4.5" />
        <div class="mx-2 flex h-10 flex-1 items-center rounded-full bg-[#f1f3f4] px-4">
          <span class="flex-1 text-[15px] text-[#5f6368]">Search Google or type a URL</span>
          <Star class="size-4.5" />
        </div>
        <Puzzle class="mx-1.5 size-5" />
        <!-- Heya's toolbar button -->
        <span
          class="grid size-9 place-items-center rounded-full"
          :class="screenshot.popup ? 'bg-[#e8eaed]' : ''"
        >
          <img src="/favicon.svg" class="size-5" />
        </span>
        <span class="mx-1.5 size-7 rounded-full bg-[#a8c7fa]" />
      </div>
      <!-- The page: a quiet new tab -->
      <div class="h-[760px] border-t border-[#e3e3e3] bg-white">
        <div class="mx-auto flex w-[560px] flex-col items-center pt-24">
          <div class="h-12 w-48 rounded-xl bg-[#eef0f3]" />
          <div class="mt-8 h-12 w-full rounded-full border border-[#e3e3e3]" />
          <div class="mt-10 flex gap-6">
            <span v-for="i in 5" :key="i" class="size-14 rounded-full bg-[#eef0f3]" />
          </div>
        </div>
      </div>

      <!-- The address bar, open over the page -->
      <div
        v-if="screenshot.text !== undefined"
        class="absolute top-[47px] right-[100px] left-[124px]"
      >
        <Dropdown :text="screenshot.text" :ask-name="screenshot.ask!" :rows="screenshot.rows" />
      </div>

      <!-- The popup, under Heya's button -->
      <div
        v-if="screenshot.popup"
        class="popup absolute top-[96px] right-[24px] overflow-hidden rounded-[10px] bg-background"
      >
        <App />
      </div>
    </div>
  </div>

  <!-- Small promo tile: 440×280 -->
  <div
    v-else-if="shot === 'tile'"
    data-shot
    class="stage grid h-[280px] w-[440px] place-items-center"
  >
    <div class="flex flex-col items-center gap-7">
      <svg viewBox="0 0 128 128" class="mark size-[88px]">
        <!-- favicon.svg inverted, so it stands out on Heya's blue -->
        <rect y="10" width="128" height="118" rx="28" fill="#d6e4f0" />
        <rect width="128" height="118" rx="28" fill="#fff" />
        <path
          d="M33 48v21h62V48"
          fill="none"
          stroke="#0B6FB8"
          stroke-width="14"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <div class="pill flex h-12 items-center gap-2.5 rounded-full bg-white pr-6 pl-5 text-[19px]">
        <span class="text-[#0b57d0]">Hey</span>
        <span class="h-6 w-px bg-[#a8c7fa]" />
        <span class="-mr-2 text-[#1f1f1f]">ask anything</span>
        <span class="h-6 w-0.5 bg-[#1f1f1f]" />
      </div>
    </div>
  </div>

  <!-- Marquee: 1400×560 -->
  <div
    v-else-if="shot === 'marquee'"
    data-shot
    class="stage flex h-[560px] w-[1400px] items-center justify-center gap-24"
  >
    <div class="flex items-center gap-8">
      <svg viewBox="0 0 128 128" class="mark size-[152px]">
        <!-- favicon.svg inverted, so it stands out on Heya's blue -->
        <rect y="10" width="128" height="118" rx="28" fill="#d6e4f0" />
        <rect width="128" height="118" rx="28" fill="#fff" />
        <path
          d="M33 48v21h62V48"
          fill="none"
          stroke="#0B6FB8"
          stroke-width="14"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span class="text-[112px] font-semibold tracking-[-0.03em] text-white">Heya</span>
    </div>
    <div class="pill flex h-20 items-center gap-4 rounded-full bg-white pr-10 pl-8 text-[32px]">
      <span class="text-[#0b57d0]">Hey</span>
      <span class="h-10 w-0.5 bg-[#a8c7fa]" />
      <span class="-mr-3.5 text-[#1f1f1f]">ask anything</span>
      <span class="h-10 w-[3px] bg-[#1f1f1f]" />
    </div>
  </div>
</template>

<style scoped>
/* Heya's blue, from its icon, deepening to the bottom right. */
.stage {
  background:
    radial-gradient(120% 90% at 0% 0%, #1583d1 0%, transparent 60%),
    linear-gradient(135deg, #0b6fb8 0%, #084f86 100%);
}

.browser {
  top: 170px;
  left: 59px;
  width: 940px;
  zoom: 1.35;
  border-radius: 14px 14px 0 0;
  box-shadow: 0 30px 80px rgb(0 20 50 / 0.45);
}
/* For the popup, the browser moves right and the headline wraps beside it. */
.stage-popup .headline {
  top: 120px;
  width: 400px;
}
.stage-popup .browser {
  top: 28px;
  left: 520px;
  width: 760px;
  zoom: 1;
}
.browser > div:first-child {
  border-radius: 14px 14px 0 0;
}

.popup {
  zoom: 1.4;
  box-shadow:
    0 8px 28px rgb(0 0 0 / 0.22),
    0 1px 3px rgb(0 0 0 / 0.12);
}

.stage-privacy .popup {
  zoom: 1.55;
}

.mark {
  filter: drop-shadow(0 10px 24px rgb(0 20 50 / 0.35));
}
.pill {
  font-family:
    system-ui,
    -apple-system,
    "Segoe UI",
    sans-serif;
  box-shadow: 0 10px 30px rgb(0 20 50 / 0.3);
}
</style>
