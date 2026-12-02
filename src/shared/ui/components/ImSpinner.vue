<script setup lang="ts">
/** A small busy ring; `light` for use on solid colour (an orange button). */
withDefaults(defineProps<{ size?: number; light?: boolean; label?: string }>(), { size: 22, label: 'Memuat' });
</script>

<template>
  <span class="im-spinner" :class="{ 'im-spinner--light': light }" :style="{ width: `${size}px`, height: `${size}px` }" role="status" :aria-label="label" />
</template>

<style scoped>
.im-spinner {
  display: inline-block;
  flex: none;
  border: 2.5px solid rgba(19, 33, 26, .14);
  border-top-color: var(--im-plum);
  border-radius: 50%;
  animation: im-spin .7s linear infinite;
}
.im-spinner--light { border-color: rgba(255, 255, 255, .35); border-top-color: #fff; }
@keyframes im-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .im-spinner { animation-duration: 1.6s; } }
</style>
