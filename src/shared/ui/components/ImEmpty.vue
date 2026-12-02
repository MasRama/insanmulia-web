<script setup lang="ts">
import type { Component } from 'vue';

/** What a list shows when it has nothing (yet), or could not load: an icon, a line, and the next step. */
defineProps<{ title: string; text?: string; icon?: Component }>();
</script>

<template>
  <div class="im-empty">
    <span v-if="icon" class="im-empty-icon" aria-hidden="true"><component :is="icon" :size="24" /></span>
    <p class="im-empty-title">{{ title }}</p>
    <p v-if="text" class="im-empty-text">{{ text }}</p>
    <div v-if="$slots.default" class="im-empty-action"><slot /></div>
  </div>
</template>

<style scoped>
.im-empty { display: grid; justify-items: center; gap: 6px; padding: 44px 20px; text-align: center; }
.im-empty-icon { display: grid; width: 52px; height: 52px; margin-bottom: 8px; place-items: center; border-radius: 15px; background: var(--im-paper); color: var(--im-plum); }
.im-empty-title { margin: 0; font-family: var(--im-display); font-size: 19px; font-weight: 800; letter-spacing: -.02em; }
.im-empty-text { max-width: 420px; margin: 0; color: var(--im-mute); font-size: 14.5px; }
.im-empty-action { margin-top: 12px; }
</style>
