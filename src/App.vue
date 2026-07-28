<script setup lang="ts">
import { ref, onMounted } from "vue";
import { PROVIDERS, getSelectedProvider } from "./providers";

const selected = ref(PROVIDERS[0].id);

onMounted(async () => {
  selected.value = (await getSelectedProvider()).id;
});

function save() {
  chrome.storage.sync.set({ provider: selected.value });
}
</script>

<template>
  <main>
    <label for="provider">Default assistant</label>
    <select id="provider" v-model="selected" @change="save">
      <option v-for="p in PROVIDERS" :key="p.id" :value="p.id">
        {{ p.name }}
      </option>
    </select>
  </main>
</template>
