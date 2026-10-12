<script setup lang="ts">
import { ref, onMounted } from "vue";
import { ASSISTANTS } from "./assistants";
import { completionsEnabled, defaultAssistant } from "./settings";

const selectedAssistant = ref(ASSISTANTS[0].id);
const completions = ref(true);

onMounted(async () => {
  selectedAssistant.value = await defaultAssistant.get();
  completions.value = await completionsEnabled.get();
});
</script>

<template>
  <main>
    <div class="field">
      <label for="assistant">Default assistant</label>
      <select
        id="assistant"
        v-model="selectedAssistant"
        @change="defaultAssistant.set(selectedAssistant)"
      >
        <option v-for="p in ASSISTANTS" :key="p.id" :value="p.id">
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
