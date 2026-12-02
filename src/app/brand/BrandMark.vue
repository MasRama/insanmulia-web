<script setup lang="ts">
/**
 * The Yayasan's badge and name, used in the site header and footer, the
 * sign-in frame and the admin bar.
 */
withDefaults(defineProps<{ tone?: 'light' | 'dark'; caption?: string }>(), { tone: 'dark', caption: 'Yayasan Pendidikan Islam Terpadu' });
</script>

<template>
  <span class="brand" :class="`brand--${tone}`">
    <img class="brand-mark" src="/brand/logo-yayasan.webp" alt="" width="40" height="40" />
    <span class="brand-text">
      <b>Insan Mulia</b>
      <small>{{ caption }}</small>
    </span>
  </span>
</template>

<style scoped>
.brand { display: inline-flex; align-items: center; gap: 12px; min-width: 0; }
.brand-mark { display: block; flex: none; width: 40px; height: 40px; }
.brand-text { min-width: 0; }
.brand-text b { display: block; font-family: var(--im-display); font-size: 20px; font-weight: 800; letter-spacing: -.02em; line-height: 1; }
.brand-text small { display: block; margin-top: 3px; overflow: hidden; color: var(--im-mute); font-size: 11.5px; font-weight: 600; letter-spacing: .01em; text-overflow: ellipsis; white-space: nowrap; }
.brand--light .brand-text b { color: #fff; }
.brand--light .brand-text small { color: rgba(255, 255, 255, .62); }
</style>
