<script setup lang="ts">
import { ref, onMounted } from "vue";
import { PROVIDERS } from "./providers";
import { completionsEnabled, defaultAssistant } from "./settings";

const selectedAssistant = ref(PROVIDERS[0].id);
const completions = ref(true);

onMounted(async () => {
  selectedAssistant.value = await defaultAssistant.get();
  completions.value = await completionsEnabled.get();
});
</script>

<template>
  <main>
    <div class="field">
      <label for="provider">Default assistant</label>
      <select
        id="provider"
        v-model="selectedAssistant"
        @change="defaultAssistant.set(selectedAssistant)"
      >
        <option v-for="p in PROVIDERS" :key="p.id" :value="p.id">
          {{ p.name }}
        </option>
      </select>
    </div>
    <label class="field">
      <input type="checkbox" v-model="completions" @change="completionsEnabled.set(completions)" />
      Suggest completions while typing
    </label>
  </main>
</template>
