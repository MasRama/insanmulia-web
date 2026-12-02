<script setup lang="ts">
import { Search, X } from '@lucide/vue';

/** A search box for a list; the clear button empties it. */
withDefaults(defineProps<{ modelValue: string; placeholder?: string; label?: string }>(), { placeholder: 'Cari', label: 'Cari' });
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <div class="im-search">
    <Search :size="18" class="im-search-icon" aria-hidden="true" />
    <input
      type="search"
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="label"
      autocomplete="off"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <button v-if="modelValue" type="button" class="im-search-clear" aria-label="Kosongkan pencarian" @click="emit('update:modelValue', '')"><X :size="16" /></button>
  </div>
</template>

<style scoped>
.im-search { display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 6px 0 14px; border: 1.5px solid var(--im-line); border-radius: 12px; background: var(--im-card); }
.im-search:focus-within { border-color: var(--im-plum); box-shadow: var(--im-focus); }
.im-search-icon { flex: none; color: var(--im-mute); }
.im-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: none; font-size: 15px; }
.im-search input::-webkit-search-cancel-button { display: none; }
.im-search-clear { display: grid; flex: none; width: 32px; height: 32px; place-items: center; border-radius: 8px; color: var(--im-mute); }
.im-search-clear:hover { background: var(--im-paper-2); color: var(--im-ink); }
</style>
