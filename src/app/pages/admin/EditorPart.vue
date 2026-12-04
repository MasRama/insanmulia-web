<script setup lang="ts">
import { ArrowRight } from '@lucide/vue';
import type { RouteLocationRaw } from 'vue-router';
import { ImSwitch } from '../../../shared/ui';

/**
 * One part of a page, numbered as it stands on the site: its name, a line
 * on what it shows, and its fields. A part the school may take off the page
 * carries a switch; a part filled from another page says where, with a link.
 */
const props = defineProps<{
  id: string;
  number: number;
  title: string;
  note?: string;
  /** Where this part's items or words are edited, when that is another page. */
  elsewhere?: { label: string; to: RouteLocationRaw };
}>();
// Left unset, the part has no switch; a boolean model would read an unset value as false.
const shown = defineModel<boolean | undefined>('shown', { default: undefined });
</script>

<template>
  <section :id="`bagian-${props.id}`" class="ep" :class="{ 'ep--off': shown === false }" :data-part="id" :aria-labelledby="`bagian-${id}-judul`">
    <header class="ep-head">
      <span class="ep-num" aria-hidden="true">{{ number }}</span>
      <div class="ep-name">
        <h2 :id="`bagian-${id}-judul`">{{ title }}</h2>
        <p v-if="shown === false" class="ep-note">Disembunyikan dari situs.</p>
        <p v-else-if="note" class="ep-note">{{ note }}</p>
      </div>
      <label v-if="shown !== undefined" class="ep-switch">
        <span>Tampil</span>
        <ImSwitch v-model="shown" :label="`Tampilkan bagian ${title}`" />
      </label>
    </header>
    <div v-if="$slots.default" class="ep-body"><slot /></div>
    <RouterLink v-if="elsewhere" :to="elsewhere.to" class="ep-elsewhere">
      {{ elsewhere.label }}
      <ArrowRight :size="17" />
    </RouterLink>
  </section>
</template>

<style scoped>
.ep {
  scroll-margin-top: 24px;
  border: 1px solid var(--im-line);
  border-radius: var(--im-radius-l);
  background: var(--im-card);
}
.ep-head { display: flex; align-items: flex-start; gap: 14px; padding: 18px 20px; }
.ep-num {
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 10px;
  background: var(--im-plum);
  color: #fff;
  font-family: var(--im-display);
  font-size: 16px;
  font-weight: 800;
}
.ep--off .ep-num { background: var(--im-line-strong); color: var(--im-ink-2); }
.ep-name { min-width: 0; flex: 1; }
.ep-name h2 { margin: 2px 0 0; font-family: var(--im-display); font-size: 20px; font-weight: 800; letter-spacing: -.01em; line-height: 1.15; }
.ep--off .ep-name h2 { color: var(--im-mute); }
.ep-note { margin: 4px 0 0; color: var(--im-mute); font-size: 13.5px; }
.ep-switch { display: flex; flex: none; align-items: center; gap: 10px; margin-top: 4px; color: var(--im-ink-2); font-size: 13px; font-weight: 700; }
.ep-body:empty { display: none; }
.ep-body { display: grid; gap: 16px; padding: 18px 20px 20px; border-top: 1px solid var(--im-line); }
.ep-elsewhere {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 20px 20px;
  padding: 12px 16px;
  border-radius: var(--im-radius);
  background: var(--im-paper);
  color: var(--im-plum);
  font-size: 14px;
  font-weight: 800;
}
.ep-body + .ep-elsewhere { margin-top: -4px; }
.ep-elsewhere:hover { background: var(--im-paper-2); }
.ep-elsewhere :deep(svg) { flex: none; transition: transform .15s; }
.ep-elsewhere:hover :deep(svg) { transform: translateX(3px); }
@media (max-width: 719px) {
  .ep { scroll-margin-top: 132px; }
  .ep-head { gap: 12px; padding: 16px; }
  .ep-switch span { display: none; }
  .ep-body { padding: 16px; }
  .ep-elsewhere { margin: 0 16px 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .ep-elsewhere :deep(svg) { transition: none; }
}
</style>
