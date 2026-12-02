<script setup lang="ts">
/**
 * A crisp white card with a hairline border, the admin's main surface. An
 * optional header carries a title, a line of description and actions.
 */
withDefaults(defineProps<{ title?: string; description?: string; flush?: boolean }>(), { flush: false });
</script>

<template>
  <section class="im-card">
    <header v-if="title || $slots.actions" class="im-card-head">
      <div class="im-card-heading">
        <h2 v-if="title" class="im-card-title">{{ title }}</h2>
        <p v-if="description" class="im-card-description">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="im-card-actions"><slot name="actions" /></div>
    </header>
    <div class="im-card-body" :class="{ 'im-card-body--flush': flush }"><slot /></div>
    <footer v-if="$slots.footer" class="im-card-foot"><slot name="footer" /></footer>
  </section>
</template>

<style scoped>
.im-card { overflow: hidden; border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-card); }
.im-card-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px 20px; padding: 22px 24px 0; }
.im-card-heading { min-width: 0; }
.im-card-title { margin: 0; font-family: var(--im-display); font-size: 21px; font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
.im-card-description { margin: 5px 0 0; color: var(--im-mute); font-size: 14.5px; }
.im-card-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.im-card-body { padding: 20px 24px 24px; }
.im-card-body--flush { padding: 12px 0 0; }
.im-card-head + .im-card-body--flush { padding-top: 16px; }
.im-card-foot { padding: 16px 24px; border-top: 1px solid var(--im-line); background: #FBF9F4; }
@media (max-width: 719px) {
  .im-card-head { padding: 18px 16px 0; }
  .im-card-body { padding: 16px 16px 18px; }
  .im-card-body--flush { padding: 8px 0 0; }
  .im-card-foot { padding: 14px 16px; }
}
</style>
