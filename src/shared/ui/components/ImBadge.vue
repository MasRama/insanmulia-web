<script setup lang="ts">
/** A short status word in a row or a table cell (Aktif, Draf, Diterima). Never a label above a headline. */
withDefaults(defineProps<{ tone?: 'green' | 'orange' | 'gray' | 'red' | 'sun' | 'forest'; dot?: boolean }>(), { tone: 'gray' });
</script>

<template>
  <span class="im-badge" :class="`im-badge--${tone}`"><span v-if="dot" class="im-badge-dot" aria-hidden="true" /><slot /></span>
</template>

<style scoped>
.im-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  border: 1.5px solid currentColor;
  border-radius: 8px;
  background: var(--im-card);
  font-size: 12.5px;
  font-weight: 800;
  white-space: nowrap;
}
.im-badge-dot { width: 7px; height: 7px; border-radius: 2px; background: currentColor; }
.im-badge--green { color: var(--im-sd); }
.im-badge--orange { color: var(--im-paud-deep); }
.im-badge--gray { color: var(--im-mute); border-color: var(--im-line); }
.im-badge--red { color: var(--im-red); }
.im-badge--sun { border-color: var(--im-sun); background: var(--im-sun); color: var(--im-ink); }
.im-badge--plum { border-color: var(--im-plum); background: var(--im-plum); color: #fff; }
</style>
