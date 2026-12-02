<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { fieldError, type HomeSectionDef } from '../../../features/content/web';
import { ImField, ImSwitch } from '../../../shared/ui';

/**
 * A list of page parts, top to bottom as on the site: each opens to its
 * texts, and one the school may take off the page carries a switch. A text
 * left empty shows the wording printed in its box. Serves the home page
 * sections (`home.ts`, with `hidden`) and the other pages (`pages.ts`).
 */
const props = defineProps<{
  sections: readonly HomeSectionDef[];
  /** Where the server reports this store's errors, e.g. `settings.home.text`. */
  path: string;
  errors?: Record<string, string[]>;
}>();
const store = defineModel<{ text: Record<string, string>; hidden?: string[] }>({ required: true });

const shown = (key: string) => !store.value.hidden?.includes(key);
function setShown(key: string, value: boolean): void {
  const hidden = store.value.hidden ?? [];
  store.value.hidden = value ? hidden.filter((entry) => entry !== key) : [...hidden, key];
}
function setText(key: string, value: string): void {
  if (value) store.value.text[key] = value;
  else delete store.value.text[key];
}
const changed = (section: HomeSectionDef) => section.texts.filter((text) => store.value.text[text.key]).length;
const hasError = (section: HomeSectionDef) => section.texts.some((text) => fieldError(props.errors, `${props.path}.${text.key}`));
</script>

<template>
  <ul class="hs">
    <li v-for="section in sections" :key="section.key" class="hs-item" :class="{ 'hs-item--off': !shown(section.key), 'hs-item--switch': section.hideable }">
      <details :open="hasError(section) || undefined">
        <summary>
          <span class="hs-name">
            <b>{{ section.label }}</b>
            <small v-if="!shown(section.key)">Disembunyikan</small>
            <small v-else-if="changed(section)">{{ changed(section) }} teks diubah</small>
          </span>
          <ChevronDown class="hs-chevron" :size="20" aria-hidden="true" />
        </summary>
        <div class="hs-body">
          <p class="hs-note">{{ section.note }}</p>
          <div class="hs-fields">
            <ImField
              v-for="text in section.texts"
              :key="text.key"
              :model-value="store.text[text.key] ?? ''"
              :label="text.label"
              :placeholder="text.fallback"
              :multiline="text.multiline"
              :rows="3"
              :maxlength="text.max"
              :error="fieldError(errors, `${path}.${text.key}`)"
              :class="{ 'hs-wide': text.multiline }"
              @update:model-value="setText(text.key, $event)"
            />
          </div>
        </div>
      </details>
      <label v-if="section.hideable" class="hs-switch">
        <span>Tampilkan</span>
        <ImSwitch :model-value="shown(section.key)" :label="`Tampilkan bagian ${section.label}`" @update:model-value="setShown(section.key, $event)" />
      </label>
    </li>
  </ul>
</template>

<style scoped>
.hs { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.hs-item { position: relative; border: 1px solid var(--im-line); border-radius: 14px; background: var(--im-card); }
.hs-item--off { background: var(--im-paper); }
summary { display: flex; min-height: 56px; align-items: center; gap: 12px; padding: 10px 16px; border-radius: 14px; cursor: pointer; list-style: none; }
.hs-item--switch summary { padding-right: 150px; }
summary::-webkit-details-marker { display: none; }
summary:focus-visible { outline: none; box-shadow: var(--im-focus); }
.hs-name { display: grid; min-width: 0; flex: 1; gap: 1px; }
.hs-name b { font-size: 15px; font-weight: 700; }
.hs-name small { color: var(--im-mute); font-size: 12.5px; font-weight: 600; }
.hs-item--off .hs-name b { color: var(--im-mute); }
.hs-chevron { flex: none; color: var(--im-mute); transition: transform .2s; }
details[open] .hs-chevron { transform: rotate(180deg); }
.hs-switch { position: absolute; top: 14px; right: 16px; display: flex; align-items: center; gap: 10px; color: var(--im-ink-2); font-size: 13px; font-weight: 600; }
.hs-body { padding: 4px 16px 18px; }
.hs-note { margin: 0 0 14px; color: var(--im-mute); font-size: 13.5px; }
.hs-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; }
.hs-wide { grid-column: 1 / -1; }
@media (max-width: 719px) {
  .hs-item--switch summary { padding-right: 76px; }
  .hs-switch span { display: none; }
  .hs-fields { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .hs-chevron { transition: none; }
}
</style>
