<script setup lang="ts">
import type { EntryImage } from '../../../features/content/web';

/**
 * A photo from the library at the width the layout needs, or, when an entry
 * has none, a solid block in the section's colour carrying its title: a
 * missing photo looks designed, never broken. The three squares are the
 * windows of the school's logo.
 */
withDefaults(
  defineProps<{
    image: EntryImage | null | undefined;
    title: string;
    /** The block's colour when there is no photo. */
    tone?: 'plum' | 'sd' | 'paud' | 'sun' | 'ink' | 'paper';
    /** The `sizes` hint for the browser's pick of width. */
    sizes?: string;
    eager?: boolean;
    /** How big the title is set in the empty block. */
    scale?: 's' | 'm' | 'l';
  }>(),
  { tone: 'plum', sizes: '(max-width: 640px) 100vw, 50vw', eager: false, scale: 'm' },
);
</script>

<template>
  <img
    v-if="image"
    class="sp sp--img"
    :src="image.md"
    :srcset="`${image.sm} 480w, ${image.md} 960w, ${image.lg} 1600w`"
    :sizes="sizes"
    :width="image.width"
    :height="image.height"
    :alt="image.alt || title"
    :loading="eager ? 'eager' : 'lazy'"
    decoding="async"
  />
  <div v-else class="sp sp--cover" :class="[`sp--${tone}`, `sp--${scale}`]" role="img" :aria-label="title">
    <span class="sp-mark" aria-hidden="true"><i /><i /><i /></span>
    <span class="sp-title" aria-hidden="true">{{ title }}</span>
  </div>
</template>

<style scoped>
.sp { display: block; width: 100%; height: 100%; }
.sp--img { object-fit: cover; }
.sp--cover {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: clamp(16px, 6%, 32px);
  overflow: hidden;
  color: #fff;
}
.sp--plum { background: var(--im-plum); }
.sp--sd { background: var(--im-sd); }
.sp--paud { background: var(--im-paud); }
.sp--ink { background: var(--im-ink); }
.sp--sun { background: var(--im-sun); color: var(--im-ink); }
.sp--paper { background: var(--im-paper-2); color: var(--im-ink); }
.sp-mark {
  position: absolute;
  top: clamp(14px, 6%, 26px);
  left: clamp(16px, 6%, 32px);
  display: flex;
  gap: 5px;
}
.sp-mark i { display: block; width: 12px; height: 16px; border-radius: 3px 3px 2px 2px; }
.sp-mark i:nth-child(1) { background: var(--im-sky); }
.sp-mark i:nth-child(2) { background: var(--im-lime); }
.sp-mark i:nth-child(3) { background: var(--im-sun); }
.sp--sun .sp-mark i:nth-child(3) { background: #fff; }
.sp-title {
  display: -webkit-box;
  overflow: hidden;
  font-family: var(--im-display);
  font-weight: 800;
  letter-spacing: -.035em;
  line-height: 1;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  line-clamp: 4;
}
.sp--s .sp-title { font-size: clamp(17px, 2.2vw, 22px); -webkit-line-clamp: 3; line-clamp: 3; }
.sp--m .sp-title { font-size: clamp(22px, 3vw, 34px); }
.sp--l .sp-title { font-size: clamp(34px, 5.4vw, 72px); }
</style>
