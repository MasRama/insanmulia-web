<script setup lang="ts">
import { computed } from 'vue';
import { DOCUMENT_INFO, DOCUMENT_KINDS, DOCUMENT_MODE_LABEL, DOCUMENT_MODES, documentModes, LEVEL_NAME, type DocumentKind, type DocumentMode, type Level, type LevelSettings } from '../../../features/ppdb/web';
import { ImCard } from '../../../shared/ui';

/**
 * What a school's online form asks families to upload: each document is
 * required, may follow later, or is not asked for. The transfer proof is
 * further left out in a wave that does not ask for one (see the waves card).
 */
const props = defineProps<{ level: Level }>();
const documents = defineModel<LevelSettings['documents']>({ required: true });
const modes = computed(() => documentModes(props.level, documents.value));

function choose(kind: DocumentKind, mode: DocumentMode): void {
  documents.value = { ...documents.value, [kind]: mode };
}
</script>

<template>
  <ImCard title="Berkas yang diunggah" :description="`Yang diminta di formulir online ${LEVEL_NAME[level]}. Wajib: formulir tidak terkirim tanpa berkas ini.`">
    <ul class="pd">
      <li v-for="kind in DOCUMENT_KINDS" :key="kind" class="pd-row" :class="{ 'pd-row--off': modes[kind] === 'off' }">
        <div class="pd-text">
          <b :id="`pd-${level}-${kind}`">{{ DOCUMENT_INFO[level][kind].label }}</b>
          <small v-if="kind === 'transfer'">Tidak diminta di gelombang yang bukti transfernya dimatikan.</small>
          <small v-else>{{ DOCUMENT_INFO[level][kind].hint }}</small>
        </div>
        <div class="pd-modes" role="radiogroup" :aria-labelledby="`pd-${level}-${kind}`">
          <label v-for="mode in DOCUMENT_MODES" :key="mode" class="pd-mode" :class="{ 'is-on': modes[kind] === mode }">
            <input type="radio" :name="`pd-${level}-${kind}`" :value="mode" :checked="modes[kind] === mode" @change="choose(kind, mode)" />
            {{ DOCUMENT_MODE_LABEL[mode] }}
          </label>
        </div>
      </li>
    </ul>
  </ImCard>
</template>

<style scoped>
.pd { display: grid; margin: 0; padding: 0; list-style: none; }
.pd-row { display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 14px 0; border-top: 1px solid var(--im-line); }
.pd-row:first-child { padding-top: 0; border-top: 0; }
.pd-row:last-child { padding-bottom: 0; }
.pd-text { display: grid; min-width: 0; gap: 2px; }
.pd-text b { font-size: 15px; font-weight: 700; }
.pd-text small { color: var(--im-mute); font-size: 13px; }
.pd-row--off .pd-text b { color: var(--im-mute); }
.pd-modes { display: grid; flex: none; grid-template-columns: repeat(3, auto); gap: 4px; padding: 4px; border: 1px solid var(--im-line); border-radius: var(--im-radius); background: var(--im-paper); }
.pd-mode { position: relative; display: flex; min-height: 38px; align-items: center; justify-content: center; padding: 0 12px; border-radius: calc(var(--im-radius) - 4px); color: var(--im-ink-2); cursor: pointer; font-size: 13.5px; font-weight: 700; white-space: nowrap; }
.pd-mode input { position: absolute; opacity: 0; pointer-events: none; }
.pd-mode:hover { background: var(--im-card); }
.pd-mode.is-on { background: var(--im-plum); color: #fff; }
.pd-mode:has(input:focus-visible) { box-shadow: var(--im-focus); }
@media (max-width: 719px) {
  .pd-row { flex-direction: column; align-items: stretch; }
  .pd-modes { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .pd-mode { padding: 0 6px; white-space: normal; text-align: center; line-height: 1.2; }
}
</style>
