import { usePreferredReducedMotion } from "@vueuse/core";
import { onUnmounted, ref, toValue, watch, type MaybeRefOrGetter } from "vue";

const TYPE_MS = 55;
const ERASE_MS = 18;
const HOLD_MS = 1800;
const GAP_MS = 450;

/**
 * Types out `examples` one after another, erasing each before the next, forever.
 * With reduced motion, shows the first example in full and stays still.
 */
export function useTypewriter(examples: MaybeRefOrGetter<string[]>) {
  const text = ref("");
  const reducedMotion = usePreferredReducedMotion();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let run = 0;

  const sleep = (ms: number) => new Promise((resolve) => (timer = setTimeout(resolve, ms)));

  async function start() {
    clearTimeout(timer);
    const current = ++run;
    const list = toValue(examples);
    text.value = "";
    if (!list.length) return;
    if (reducedMotion.value === "reduce") {
      text.value = list[0];
      return;
    }

    for (let i = 0; current === run; i = (i + 1) % list.length) {
      const example = list[i];
      while (current === run && text.value.length < example.length) {
        // A little unevenness reads as a person typing rather than a ticker.
        await sleep(TYPE_MS * (0.6 + Math.random() * 0.8));
        if (current === run) text.value = example.slice(0, text.value.length + 1);
      }
      await sleep(HOLD_MS);
      while (current === run && text.value.length > 0) {
        await sleep(ERASE_MS);
        if (current === run) text.value = text.value.slice(0, -1);
      }
      await sleep(GAP_MS);
    }
  }

  watch(() => [toValue(examples).join("\n"), reducedMotion.value], start, { immediate: true });
  onUnmounted(() => {
    run++;
    clearTimeout(timer);
  });

  return text;
}
