<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, TriangleAlert } from '@lucide/vue';

/** A block of information inside a page or dialog. */
withDefaults(defineProps<{ tone?: 'info' | 'warn' | 'bad' | 'good' }>(), { tone: 'info' });
</script>

<template>
  <div class="im-notice" :class="`im-notice--${tone}`" :role="tone === 'bad' ? 'alert' : 'status'">
    <CircleAlert v-if="tone === 'bad'" :size="19" class="im-notice-icon" />
    <TriangleAlert v-else-if="tone === 'warn'" :size="19" class="im-notice-icon" />
    <CircleCheck v-else-if="tone === 'good'" :size="19" class="im-notice-icon" />
    <Info v-else :size="19" class="im-notice-icon" />
    <div class="im-notice-text"><slot /></div>
  </div>
</template>

<style scoped>
.im-notice { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border: 1.5px solid var(--im-line); border-radius: 14px; background: var(--im-card); font-size: 14.5px; }
.im-notice-icon { flex: none; margin-top: 1px; }
.im-notice-text { min-width: 0; }
.im-notice--info .im-notice-icon { color: var(--im-plum); }
.im-notice--good { border-color: var(--im-sd); }
.im-notice--good .im-notice-icon { color: var(--im-sd); }
.im-notice--warn { border-color: var(--im-sun); background: var(--im-sun-soft); }
.im-notice--warn .im-notice-icon { color: #8A5A00; }
.im-notice--bad { border-color: var(--im-red); background: var(--im-red-soft); }
.im-notice--bad .im-notice-icon { color: var(--im-red); }
</style>
