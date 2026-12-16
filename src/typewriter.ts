import { usePreferredReducedMotion } from "@vueuse/core";
import { onUnmounted, reactive, toValue, watch, type MaybeRefOrGetter } from "vue";

const TYPE_MS = 70;
// The pause before Space: just a beat longer than a keystroke, so it reads as one flow.
const KEYWORD_HOLD_MS = 160;
const QUESTION_HOLD_MS = 2000;
const GAP_MS = 250;

/** What the address bar demo shows at a given moment. */
export interface OmniboxDemoState {
  /** `search` while `hey` is being typed, `keyword` once Space switched to Heya. */
  mode: "search" | "keyword";
  /** What's typed into the bar: `hey` in search mode, the question in keyword mode. */
  text: string;
  /** Nothing is being typed, so the caret blinks. */
  idle: boolean;
}

/**
 * Plays the address bar flow over and over: types `hey`, presses Space, and types one
 * of `examples` as the question, moving to the next example on each round.
 * With reduced motion, shows the first example in keyword mode and stays still.
 */
export function useOmniboxDemo(examples: MaybeRefOrGetter<string[]>) {
  const state = reactive<OmniboxDemoState>({
    mode: "search",
    text: "",
    idle: true,
  });
  const reducedMotion = usePreferredReducedMotion();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let run = 0;

  const sleep = (ms: number) => new Promise((resolve) => (timer = setTimeout(resolve, ms)));

  function reset(mode: OmniboxDemoState["mode"], text = "") {
    Object.assign(state, { mode, text, idle: true });
  }

  /** Types `target` after what's in the bar; false if a newer run took over. */
  async function type(target: string, current: number) {
    state.idle = false;
    while (current === run && state.text.length < target.length) {
      // A little unevenness reads as a person typing rather than a ticker.
      await sleep(TYPE_MS * (0.6 + Math.random() * 0.8));
      if (current === run) state.text = target.slice(0, state.text.length + 1);
    }
    state.idle = true;
    return current === run;
  }

  async function start() {
    clearTimeout(timer);
    const current = ++run;
    const list = toValue(examples);
    if (!list.length) return reset("search");
    if (reducedMotion.value === "reduce") return reset("keyword", list[0]);

    for (let i = 0; current === run; i = (i + 1) % list.length) {
      reset("search");
      await sleep(GAP_MS);
      if (!(await type("hey", current))) return;

      // Space right after the keyword switches the bar to Heya, as in Chrome.
      await sleep(KEYWORD_HOLD_MS);
      if (current !== run) return;
      reset("keyword");

      if (!(await type(list[i], current))) return;
      await sleep(QUESTION_HOLD_MS);
    }
  }

  watch(() => [toValue(examples).join("\n"), reducedMotion.value], start, {
    immediate: true,
  });
  onUnmounted(() => {
    run++;
    clearTimeout(timer);
  });

  return state;
}
