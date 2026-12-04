<script setup lang="ts">
import { fieldError, type HomeTextDef } from '../../../features/content/web';
import { ImField } from '../../../shared/ui';

/**
 * The editable words of one part of a page (`home.ts`, `pages.ts`). A text
 * left empty shows the wording printed in its box, so clearing a box puts
 * the approved sentence back.
 */
defineProps<{
  texts: readonly HomeTextDef[];
  /** Where the server reports this store's errors, e.g. `settings.home.text`. */
  path: string;
  errors?: Record<string, string[]>;
}>();
const store = defineModel<{ text: Record<string, string> }>({ required: true });

function setText(key: string, value: string): void {
  if (value) store.value.text[key] = value;
  else delete store.value.text[key];
}
</script>

<template>
  <div class="tf">
    <ImField
      v-for="text in texts"
      :key="text.key"
      :model-value="store.text[text.key] ?? ''"
      :label="text.label"
      :placeholder="text.fallback"
      :multiline="text.multiline"
      :rows="3"
      :maxlength="text.max"
      :error="fieldError(errors, `${path}.${text.key}`)"
      :class="{ 'tf-wide': text.multiline }"
      @update:model-value="setText(text.key, $event)"
    />
  </div>
</template>

<style scoped>
.tf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; }
.tf-wide { grid-column: 1 / -1; }
@media (max-width: 719px) {
  .tf { grid-template-columns: minmax(0, 1fr); }
}
</style>
