<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import type { Portal } from '../../../features/content/web';
import { adminPageOf } from '../../admin-pages';
import { rememberPortal, useAdminPortal } from '../../admin-portal';
import { PORTAL_SHORT, portalRoute } from '../../content-admin';

/**
 * Yayasan, SDIT, PAUD: the site the menu and the page list show. On a page
 * of one site it opens the same page of the other (Beranda to Beranda); on a
 * screen that belongs to no site it only changes the menu.
 */
defineProps<{ tone?: 'light' | 'dark' }>();
const route = useRoute();
const router = useRouter();
const { current, editable } = useAdminPortal();

async function choose(portal: Portal): Promise<void> {
  if (portal === current.value) return;
  const admin = route.meta.admin;
  if (!admin?.portal) {
    rememberPortal(portal);
    return;
  }
  const page = admin.page ?? (typeof route.params.type === 'string' && route.name === portalRoute(admin.portal).entries ? route.params.type : undefined);
  const same = page ? adminPageOf(portal, page) : undefined;
  await router.push(same ? same.route : { name: portalRoute(portal).home });
}
</script>

<template>
  <div v-if="editable.length > 1" class="sw" :class="`sw--${tone ?? 'dark'}`" role="radiogroup" aria-label="Situs yang diedit">
    <button
      v-for="portal in editable"
      :key="portal"
      type="button"
      role="radio"
      :aria-checked="current === portal"
      :class="[`sw-${portal}`, { on: current === portal }]"
      @click="choose(portal)"
    >
      {{ PORTAL_SHORT[portal] }}
    </button>
  </div>
</template>

<style scoped>
.sw { display: grid; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: 4px; padding: 4px; border-radius: 14px; }
.sw--dark { background: rgba(255, 255, 255, .1); }
.sw--light { border: 1px solid var(--im-line); background: var(--im-paper-2); }
.sw button { height: 40px; border-radius: 10px; font-size: 14px; font-weight: 800; transition: background-color .15s, color .15s; }
.sw--dark button { color: rgba(255, 255, 255, .75); }
.sw--dark button:hover:not(.on) { background: rgba(255, 255, 255, .08); color: #fff; }
.sw--light button { color: var(--im-ink-2); }
.sw--light button:hover:not(.on) { background: var(--im-card); }
.sw button:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--im-sun); }
.sw .sw-yayasan.on { background: var(--im-sun); color: var(--im-plum); }
.sw .sw-sd.on { background: var(--im-sd); color: #fff; }
.sw .sw-paud.on { background: var(--im-paud); color: #fff; }
@media (prefers-reduced-motion: reduce) {
  .sw button { transition: none; }
}
</style>
