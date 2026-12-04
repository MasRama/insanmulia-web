<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { pageSections, type Portal } from '../../../features/content/web';
import { ImButton, ImNotice } from '../../../shared/ui';
import { usePortalSettings } from './portal-settings';
import TextFields from './TextFields.vue';

/**
 * The heading and intro at the top of a list page on the site, edited above
 * the list itself. Folded to one line showing the heading, so the list stays
 * the first thing on the screen.
 */
const props = defineProps<{ portal: Portal; page: string }>();
const state = usePortalSettings(() => props.portal);
const { draft, errors, loading, loadError, saving, dirty } = state;
const section = computed(() => pageSections(props.portal).find((candidate) => candidate.key === props.page));
const title = computed(() => {
  const key = `${props.page}.title`;
  return draft.pages.text[key] || section.value?.texts.find((text) => text.key === key)?.fallback || '';
});
const open = ref(false);
watch(dirty, (changed) => {
  if (changed) open.value = true;
});
</script>

<template>
  <form v-if="section" class="ph" novalidate @submit.prevent="state.save">
    <details :open="open" @toggle="open = ($event.target as HTMLDetailsElement).open">
      <summary class="ph-head">
        <span class="ph-name">
          <b>Judul halaman</b>
          <span>{{ title }}</span>
        </span>
        <span class="ph-toggle">{{ open ? 'Tutup' : 'Ubah' }}<ChevronDown :size="16" /></span>
      </summary>
      <div class="ph-body">
        <p class="ph-note">Tampil di paling atas halaman ini di situs. Teks yang dikosongkan memakai kalimat bawaan di kotaknya.</p>
        <ImNotice v-if="loadError" tone="bad">{{ loadError }}</ImNotice>
        <TextFields v-else-if="!loading" v-model="draft.pages" :texts="section.texts" path="settings.pages.text" :errors="errors" />
        <div v-if="dirty" class="ph-bar">
          <ImButton variant="outline" size="sm" @click="state.discard">Batal</ImButton>
          <ImButton type="submit" size="sm" :loading="saving">Simpan judul</ImButton>
        </div>
      </div>
    </details>
  </form>
</template>

<style scoped>
.ph { border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-card); }
.ph-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px; border-radius: var(--im-radius-l); cursor: pointer; list-style: none; }
.ph-head::-webkit-details-marker { display: none; }
.ph-head:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--im-sun); }
.ph-name { display: flex; min-width: 0; align-items: baseline; gap: 10px; }
.ph-name b { flex: none; font-size: 14.5px; }
.ph-name span { overflow: hidden; color: var(--im-mute); font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.ph-toggle { display: inline-flex; flex: none; align-items: center; gap: 4px; color: var(--im-plum); font-size: 14px; font-weight: 800; }
.ph-toggle svg { transition: transform .15s; }
details[open] .ph-toggle svg { transform: rotate(180deg); }
.ph-body { display: grid; gap: 14px; padding: 16px 18px 18px; border-top: 1px solid var(--im-line); }
.ph-note { margin: 0; color: var(--im-mute); font-size: 13.5px; }
.ph-bar { display: flex; justify-content: flex-end; gap: 10px; }
@media (max-width: 719px) {
  .ph-head { padding: 14px 16px; }
  .ph-body { padding: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .ph-toggle svg { transition: none; }
}
</style>
