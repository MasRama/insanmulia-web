<script setup lang="ts">
import { ClipboardList, ExternalLink, Images, LayoutGrid, LogOut, Menu, ShieldCheck, UserRound, X } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useAuthSession } from '../../features/auth/web';
import { provideMediaClient } from '../../features/media/web';
import { ImAvatar, ImToaster } from '../../shared/ui';
import { roleLabel } from '../account';
import { adminPages } from '../admin-pages';
import { useNewRegistrations, usePortalSummary } from '../admin-counts';
import { useAdminPortal } from '../admin-portal';
import { mediaClient } from '../cms';
import BrandMark from '../brand/BrandMark.vue';
import { PORTAL_SHORT, portalRoute } from '../content-admin';
import { adminNavigation, canEnter, sectionOf } from '../navigation';
import PortalSwitcher from '../pages/admin/PortalSwitcher.vue';

/**
 * The admin panel's frame, laid out like the site it edits: a plum sidebar
 * on wide screens with the site switcher, the registrations waiting, the
 * pages of the site in the order of its menu, and the rest under Lainnya.
 * On a phone, a top bar, a bottom bar for what is used most, and the same
 * sidebar as a drawer. Every entry shows only when the session may open it,
 * the rule its API enforces.
 */
const route = useRoute();
// Every photo and document field in the panel uploads through this client.
provideMediaClient(mediaClient);
const router = useRouter();
const session = useAuthSession();
const { current } = useAdminPortal();

const groups = computed(() => adminNavigation(router.options.routes, session.allows));
const top = computed(() => groups.value.find((group) => group.key === 'main')?.links ?? []);
const more = computed(() => groups.value.filter((group) => group.key !== 'main').flatMap((group) => group.links));
const section = computed(() => sectionOf(route));
const pages = computed(() => (current.value ? adminPages(current.value) : []));
const summary = usePortalSummary(() => current.value);
const fresh = useNewRegistrations();

/** The page of the current site this screen edits: its editor's, or the list its entry sits in. */
const activePage = computed(() => {
  const admin = route.meta.admin;
  if (!admin?.portal || admin.portal !== current.value) return undefined;
  if (admin.page) return admin.page;
  return typeof route.params.type === 'string' ? route.params.type : undefined;
});
const onPortalHome = computed(() => route.name === 'dashboard' || (current.value !== null && route.name === portalRoute(current.value).home));
const homeLink = computed(() => (current.value ? { name: portalRoute(current.value).home } : { name: 'dashboard' }));
const may = (name: string) => canEnter(router.resolve({ name }).meta, session.allows);

const user = computed(() => session.user.value);
const roles = computed(() => (user.value?.roles ?? []).map((slug) => roleLabel({ slug, name: slug })).join(', ') || 'Tanpa peran');

const drawer = ref(false);
watch(() => route.fullPath, () => (drawer.value = false));
watch(drawer, (open) => document.body.classList.toggle('im-locked', open));

const leaving = ref(false);
async function signOut(): Promise<void> {
  if (leaving.value) return;
  leaving.value = true;
  await session.logout();
  leaving.value = false;
  await router.replace({ name: 'login' });
}
</script>

<template>
  <div class="im admin" data-testid="admin-shell">
    <a href="#admin-main" class="admin-skip">Lompat ke isi</a>

    <header class="admin-bar">
      <RouterLink :to="homeLink" class="admin-bar-brand" aria-label="Beranda admin"><BrandMark caption="Panel admin" /></RouterLink>
      <button type="button" class="admin-bar-menu" aria-label="Buka menu" :aria-expanded="drawer" aria-controls="admin-side" @click="drawer = true">
        <Menu :size="22" />
      </button>
    </header>

    <div v-if="drawer" class="admin-scrim" aria-hidden="true" @click="drawer = false" />

    <aside id="admin-side" class="admin-side" :class="{ 'admin-side--open': drawer }" aria-label="Navigasi admin">
      <div class="admin-side-top">
        <RouterLink :to="homeLink" class="admin-side-brand"><BrandMark tone="light" caption="Panel admin" /></RouterLink>
        <button type="button" class="admin-side-close" aria-label="Tutup menu" @click="drawer = false"><X :size="20" /></button>
      </div>

      <div v-if="current" class="admin-side-switch">
        <p class="admin-nav-label">Situs yang diedit</p>
        <PortalSwitcher tone="dark" />
      </div>

      <nav class="admin-nav">
        <div v-if="top.length" class="admin-nav-group">
          <RouterLink
            v-for="link in top"
            :key="link.name"
            :to="{ name: link.name }"
            class="admin-nav-link"
            :class="{ on: section === link.section }"
            :aria-current="section === link.section ? 'page' : undefined"
          >
            <component :is="link.icon" v-if="link.icon" :size="19" />
            {{ link.label }}
            <span v-if="link.name === 'ppdb' && fresh" class="admin-nav-badge">{{ fresh }} baru</span>
          </RouterLink>
        </div>

        <div v-if="current" class="admin-nav-group">
          <RouterLink :to="{ name: portalRoute(current).home }" class="admin-nav-label admin-nav-label--link">Halaman {{ PORTAL_SHORT[current] }}</RouterLink>
          <RouterLink
            v-for="page in pages"
            :key="page.key"
            :to="page.route"
            class="admin-nav-link"
            :class="{ on: activePage === page.key }"
            :aria-current="activePage === page.key ? 'page' : undefined"
            :data-page="page.key"
          >
            <component :is="page.icon" :size="19" />
            {{ page.label }}
            <span v-if="page.type && summary.get(page.type)?.total" class="admin-nav-count">{{ summary.get(page.type)?.total }}</span>
          </RouterLink>
        </div>

        <div v-if="more.length" class="admin-nav-group">
          <p class="admin-nav-label">Lainnya</p>
          <RouterLink
            v-for="link in more"
            :key="link.name"
            :to="{ name: link.name }"
            class="admin-nav-link"
            :class="{ on: section === link.section }"
            :aria-current="section === link.section ? 'page' : undefined"
          >
            <component :is="link.icon" v-if="link.icon" :size="19" />
            {{ link.label }}
          </RouterLink>
        </div>
      </nav>

      <div class="admin-side-foot">
        <a href="/" class="admin-nav-link" target="_blank" rel="noopener"><ExternalLink :size="19" />Lihat situs</a>
        <div v-if="user" class="admin-me">
          <ImAvatar :name="user.name" :size="38" />
          <div class="admin-me-text">
            <b>{{ user.name }}</b>
            <span>{{ roles }}</span>
          </div>
        </div>
        <div class="admin-me-links">
          <RouterLink :to="{ name: 'profile' }" class="admin-me-link" :class="{ on: section === 'profile' }"><UserRound :size="17" />Profil</RouterLink>
          <RouterLink :to="{ name: 'security' }" class="admin-me-link" :class="{ on: section === 'security' }"><ShieldCheck :size="17" />Keamanan</RouterLink>
          <button type="button" class="admin-me-link" :disabled="leaving" @click="signOut"><LogOut :size="17" />Keluar</button>
        </div>
      </div>
    </aside>

    <main id="admin-main" class="admin-main" tabindex="-1"><slot /></main>

    <nav class="admin-tabs" aria-label="Menu cepat">
      <RouterLink :to="homeLink" class="admin-tab" :class="{ on: onPortalHome || activePage !== undefined }"><LayoutGrid :size="21" />Halaman</RouterLink>
      <RouterLink v-if="may('ppdb')" :to="{ name: 'ppdb' }" class="admin-tab" :class="{ on: section === 'ppdb' }">
        <ClipboardList :size="21" />PPDB
        <span v-if="fresh" class="admin-tab-dot">{{ fresh }}</span>
      </RouterLink>
      <RouterLink v-if="may('media')" :to="{ name: 'media' }" class="admin-tab" :class="{ on: section === 'media' }"><Images :size="21" />Foto</RouterLink>
      <button type="button" class="admin-tab" :aria-expanded="drawer" aria-controls="admin-side" @click="drawer = true"><Menu :size="21" />Menu</button>
    </nav>
    <ImToaster />
  </div>
</template>

<style scoped>
.admin { min-height: 100dvh; }
.admin-skip { position: absolute; top: -60px; left: 16px; z-index: 3000; padding: 10px 14px; border-radius: 10px; background: var(--im-sun); color: var(--im-ink); font-weight: 800; }
.admin-skip:focus { top: 12px; }

.admin-bar {
  position: sticky;
  top: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: calc(64px + var(--im-safe-top));
  padding: var(--im-safe-top) 12px 0 16px;
  border-bottom: 1px solid var(--im-line);
  background: var(--im-card);
}
.admin-bar-menu { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 12px; background: var(--im-paper-2); }

.admin-scrim { position: fixed; inset: 0; z-index: 1490; background: rgba(10, 24, 16, .5); }
.admin-side {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 1500;
  display: flex;
  width: min(300px, 86vw);
  flex-direction: column;
  overflow-y: auto;
  padding: calc(18px + var(--im-safe-top)) 14px calc(18px + var(--im-safe-bottom));
  background: var(--im-plum);
  color: #fff;
  transform: translateX(-100%);
  transition: transform .28s cubic-bezier(.32, .72, 0, 1);
  visibility: hidden;
}
.admin-side--open { transform: none; visibility: visible; }
.admin-side-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 6px 22px; }
.admin-side-close { display: grid; width: 40px; height: 40px; place-items: center; border-radius: 12px; background: rgba(255, 255, 255, .1); color: #fff; }

.admin-side-switch { display: grid; gap: 0; margin-bottom: 18px; }
.admin-nav { display: grid; gap: 18px; }
.admin-nav-group { display: grid; gap: 2px; }
.admin-nav-label { margin: 0 0 6px; padding: 0 12px; color: rgba(255, 255, 255, .5); font-size: 11.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.admin-nav-label--link { display: block; }
.admin-nav-label--link:hover { color: #fff; }
.admin-nav-badge { margin-left: auto; padding: 1px 8px; border-radius: 999px; background: var(--im-sun); color: var(--im-plum); font-size: 12px; font-weight: 800; }
.admin-nav-count { margin-left: auto; color: rgba(255, 255, 255, .5); font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
.admin-nav-link.on .admin-nav-count { color: var(--im-mute); }
.admin-nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 12px;
  color: rgba(255, 255, 255, .78);
  font-size: 14.5px;
  font-weight: 700;
}
.admin-nav-link:hover { background: rgba(255, 255, 255, .08); color: #fff; }
.admin-nav-link.on { background: #fff; color: var(--im-plum); }
.admin-nav-link :deep(svg) { flex: none; }

.admin-side-foot { display: grid; gap: 10px; margin-top: auto; padding-top: 24px; }
.admin-me { display: flex; align-items: center; gap: 12px; padding: 14px 12px 4px; border-top: 1px solid rgba(255, 255, 255, .14); }
.admin-me :deep(.im-avatar) { background: var(--im-sun); color: var(--im-ink); }
.admin-me-text { min-width: 0; }
.admin-me-text b { display: block; overflow: hidden; font-size: 14.5px; text-overflow: ellipsis; white-space: nowrap; }
.admin-me-text span { display: block; overflow: hidden; color: rgba(255, 255, 255, .62); font-size: 12.5px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.admin-me-links { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 6px; }
.admin-me-link { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border-radius: 10px; color: rgba(255, 255, 255, .78); font-size: 13px; font-weight: 700; }
.admin-me-link:hover, .admin-me-link.on { background: rgba(255, 255, 255, .1); color: #fff; }

.admin-main { min-width: 0; padding-bottom: calc(68px + var(--im-safe-bottom)); outline: 0; }

.admin-tabs {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 950;
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  height: calc(64px + var(--im-safe-bottom));
  padding: 6px 6px var(--im-safe-bottom);
  border-top: 1px solid var(--im-line);
  background: var(--im-card);
}
.admin-tab { position: relative; display: grid; place-content: center; justify-items: center; gap: 3px; border-radius: 12px; color: var(--im-mute); font-size: 12px; font-weight: 800; }
.admin-tab.on { color: var(--im-plum); }
.admin-tab.on :deep(svg) { color: var(--im-sd); }
.admin-tab-dot { position: absolute; top: 2px; left: calc(50% + 6px); min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: var(--im-sun); color: var(--im-plum); font-size: 11.5px; font-weight: 800; line-height: 20px; text-align: center; }

@media (min-width: 1024px) {
  .admin { display: grid; grid-template-columns: 272px minmax(0, 1fr); }
  .admin-bar, .admin-scrim, .admin-side-close, .admin-tabs { display: none; }
  .admin-main { padding-bottom: 0; }
  .admin-side {
    position: sticky;
    width: auto;
    height: 100dvh;
    transform: none;
    transition: none;
    visibility: visible;
  }
}
@media (prefers-reduced-motion: reduce) {
  .admin-side { transition: none; }
}
</style>
