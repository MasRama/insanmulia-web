<script setup lang="ts">
import { ArrowRight, ClipboardList, ExternalLink, ImageOff } from '@lucide/vue';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthSession } from '../../../features/auth/web';
import { PORTAL_INFO, type Portal } from '../../../features/content/web';
import { ImButton, ImNotice, count } from '../../../shared/ui';
import { adminPages } from '../../admin-pages';
import { useNewRegistrations, usePortalSummary } from '../../admin-counts';
import { useAdminPortal } from '../../admin-portal';
import { PORTAL_SHORT } from '../../content-admin';
import PortalSwitcher from './PortalSwitcher.vue';

/**
 * Where the admin opens: a greeting, the registrations waiting for the
 * committee, and the pages of the site being edited, each a tap away from
 * its editor. `/admin` shows the site last opened, `/admin/<portal>` that one.
 */
defineProps<{ portal?: Portal }>();
const session = useAuthSession();
const { current } = useAdminPortal();
const firstName = computed(() => session.user.value?.name.trim().split(/\s+/)[0] ?? '');

const pages = computed(() => (current.value ? adminPages(current.value) : []));
const summary = usePortalSummary(() => current.value);
const fresh = useNewRegistrations();
const missing = computed(() => [...summary.value.values()].filter((row) => pages.value.some((page) => page.type === row.type)).reduce((sum, row) => sum + row.withoutImage, 0));

function facts(type: string | undefined): string | null {
  const row = type ? summary.value.get(type) : undefined;
  if (!type) return null;
  if (!row || row.total === 0) return 'Belum ada isi';
  return `${row.total} isi · ${row.published} terbit`;
}
</script>

<template>
  <div class="ah" data-testid="dashboard-page">
    <header class="ah-head">
      <p class="ah-hello">Assalamu'alaikum{{ firstName ? `, ${firstName}` : '' }}.</p>
      <p class="ah-lead">Pilih situs, lalu pilih halaman yang ingin diubah. Menu di sini sama dengan menu di situsnya.</p>
    </header>

    <RouterLink v-if="fresh !== null" :to="{ name: 'ppdb' }" class="ah-ppdb" :class="{ 'ah-ppdb--quiet': fresh === 0 }">
      <span class="ah-ppdb-icon"><ClipboardList :size="22" /></span>
      <span class="ah-ppdb-text">
        <b>{{ fresh === 0 ? 'Pendaftar PPDB' : `${fresh} pendaftar PPDB baru` }}</b>
        <span>{{ fresh === 0 ? 'Semua pendaftaran sudah diperiksa.' : 'Belum diperiksa panitia.' }}</span>
      </span>
      <ArrowRight :size="20" class="ah-go" />
    </RouterLink>

    <template v-if="current">
      <PortalSwitcher tone="light" class="ah-switch" />

      <div class="ah-site">
        <h1>Halaman {{ PORTAL_SHORT[current] }}</h1>
        <ImButton variant="outline" size="sm" :href="pages[0]?.sitePath ?? '/'" target="_blank"><ExternalLink :size="16" />Buka situs</ImButton>
      </div>
      <p class="ah-site-name">{{ PORTAL_INFO[current].name }}</p>

      <ImNotice v-if="missing > 0" tone="warn" data-testid="missing-images">
        <b>{{ count(missing, 'konten') }} belum punya gambar.</b>
        Situs menampilkan sampul polos sampai fotonya diunggah.
      </ImNotice>

      <ul class="ah-pages" :aria-label="`Halaman ${PORTAL_SHORT[current]}`">
        <li v-for="page in pages" :key="page.key">
          <RouterLink :to="page.route" class="ah-page" :data-page="page.key">
            <span class="ah-page-icon"><component :is="page.icon" :size="20" /></span>
            <span class="ah-page-text">
              <b>{{ page.label }}</b>
              <span v-if="facts(page.type)">{{ facts(page.type) }}</span>
              <span v-else>Teks dan foto halaman</span>
            </span>
            <span v-if="page.type && (summary.get(page.type)?.withoutImage ?? 0) > 0" class="ah-flag"><ImageOff :size="14" />{{ summary.get(page.type)?.withoutImage }}</span>
            <ArrowRight :size="18" class="ah-go" />
          </RouterLink>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.ah { width: 100%; max-width: 1120px; margin: 0 auto; padding: 36px 40px 72px; }
.ah-head { display: grid; gap: 8px; margin-bottom: 22px; }
.ah-hello { margin: 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.03em; line-height: 1.05; }
.ah-lead { max-width: 620px; margin: 0; color: var(--im-ink-2); font-size: 15.5px; }

.ah-ppdb { display: flex; align-items: center; gap: 14px; margin-bottom: 28px; padding: 16px 18px; border-radius: var(--im-radius-l); background: var(--im-sun); color: var(--im-plum); }
.ah-ppdb--quiet { border: 1px solid var(--im-line); background: var(--im-card); color: var(--im-ink); }
.ah-ppdb-icon { display: grid; flex: none; width: 44px; height: 44px; place-items: center; border-radius: 13px; background: var(--im-plum); color: var(--im-sun); }
.ah-ppdb-text { display: grid; flex: 1; gap: 1px; }
.ah-ppdb-text b { font-family: var(--im-display); font-size: 19px; font-weight: 800; }
.ah-ppdb-text span { color: var(--im-ink-2); font-size: 14px; font-weight: 600; }
.ah-go { flex: none; transition: transform .15s; }
.ah-ppdb:hover .ah-go, .ah-page:hover .ah-go { transform: translateX(3px); }

.ah-switch { display: none; margin-bottom: 18px; }
.ah-site { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ah-site h1 { margin: 0; font-family: var(--im-display); font-size: 28px; font-weight: 800; letter-spacing: -.02em; }
.ah-site-name { margin: 2px 0 16px; color: var(--im-mute); font-size: 14px; font-weight: 700; }
.ah-pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; margin: 16px 0 0; padding: 0; list-style: none; }
.ah-page { display: flex; height: 100%; align-items: center; gap: 12px; padding: 14px 16px; border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-card); }
.ah-page:hover, .ah-page:focus-visible { border-color: var(--im-plum); }
.ah-page-icon { display: grid; flex: none; width: 40px; height: 40px; place-items: center; border-radius: 12px; background: var(--im-paper-2); color: var(--im-plum); }
.ah-page-text { display: grid; min-width: 0; flex: 1; gap: 1px; }
.ah-page-text b { font-size: 15.5px; }
.ah-page-text span { color: var(--im-mute); font-size: 13px; font-weight: 600; }
.ah-flag { display: inline-flex; flex: none; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; background: var(--im-sun); color: var(--im-plum); font-size: 12px; font-weight: 800; }
.ah-page .ah-go { color: var(--im-faint); }

@media (max-width: 1023px) {
  .ah { padding: 22px 16px 40px; }
  .ah-hello { font-size: 30px; }
  .ah-switch { display: grid; }
  .ah-ppdb { margin-bottom: 20px; }
  .ah-pages { grid-template-columns: minmax(0, 1fr); gap: 0; overflow: hidden; border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-card); }
  .ah-page { border: 0; border-top: 1px solid var(--im-line); border-radius: 0; }
  .ah-pages li:first-child .ah-page { border-top: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ah-go { transition: none; }
}
</style>
