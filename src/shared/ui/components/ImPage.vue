<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';
import { RouterLink, type RouteLocationRaw } from 'vue-router';

/**
 * An admin screen: an optional way back, the title in Bricolage, one line
 * of description, the screen's actions on the right, then its content.
 */
defineProps<{
  title: string;
  description?: string;
  back?: { label: string; to: RouteLocationRaw };
  narrow?: boolean;
}>();
</script>

<template>
  <div class="im-page" :class="{ 'im-page--narrow': narrow }">
    <RouterLink v-if="back" :to="back.to" class="im-page-back"><ArrowLeft :size="16" />{{ back.label }}</RouterLink>
    <header class="im-page-head">
      <div class="im-page-heading">
        <h1 class="im-page-title">{{ title }}</h1>
        <p v-if="description" class="im-page-description">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="im-page-actions"><slot name="actions" /></div>
    </header>
    <div class="im-page-body"><slot /></div>
  </div>
</template>

<style scoped>
.im-page { width: 100%; max-width: 1120px; margin: 0 auto; padding: 36px 40px 72px; }
.im-page--narrow { max-width: 760px; }
.im-page-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 14px; color: var(--im-mute); font-size: 14px; font-weight: 700; }
.im-page-back:hover { color: var(--im-ink); }
.im-page-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px 24px; }
.im-page-heading { min-width: 0; }
.im-page-title { margin: 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.035em; line-height: 1; overflow-wrap: anywhere; }
.im-page-description { max-width: 620px; margin: 10px 0 0; color: var(--im-ink-2); font-size: 15.5px; }
.im-page-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.im-page-body { display: grid; gap: 20px; margin-top: 28px; }
@media (max-width: 719px) {
  .im-page { padding: 22px 16px 56px; }
  .im-page-title { font-size: 30px; }
  .im-page-body { gap: 16px; margin-top: 20px; }
}
</style>
