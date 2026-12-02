<script setup lang="ts">
import { useId } from 'vue';

/** A labelled native select, the field's sibling for a short list of choices. */
defineProps<{
  label: string;
  modelValue: string | number | null | undefined;
  options: readonly { value: string | number; label: string }[];
  error?: string;
  hint?: string;
  disabled?: boolean;
  placeholder?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const id = useId();
</script>

<template>
  <div class="im-select-field" :class="{ 'im-select-field--error': error }">
    <label :for="id" class="im-select-label">{{ label }}</label>
    <select
      :id="id"
      class="im-select"
      :value="modelValue ?? ''"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
    <p v-if="error" class="im-select-error" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="im-select-hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.im-select-field { display: grid; gap: 7px; min-width: 0; }
.im-select-label { font-size: 14px; font-weight: 700; }
.im-select-field--error .im-select { border-color: var(--im-red); }
.im-select-error { margin: 0; color: var(--im-red); font-size: 13.5px; font-weight: 600; }
.im-select-hint { margin: 0; color: var(--im-mute); font-size: 13.5px; }
</style>
