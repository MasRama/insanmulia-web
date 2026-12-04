<script setup lang="ts">
import { ArrowLeft, ExternalLink } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { PORTAL_INFO, type Portal } from '../../../features/content/web';
import { ImButton, ImDialog, ImNotice, ImSpinner, dateTimeShort } from '../../../shared/ui';
import { PORTAL_SHORT, portalRoute } from '../../content-admin';
import type { PortalSettingsState } from './portal-settings';

/**
 * The frame every page editor shares: the page's name with a way to see it
 * on the site, a map of its parts in the order they stand on the page (a
 * column beside the parts on wide screens, a row of chips on a phone), the
 * parts themselves, and one bar to save them.
 */
const props = defineProps<{
  state: PortalSettingsState;
  portal: Portal;
  title: string;
  description: string;
  sitePath: string;
  parts: readonly { key: string; label: string }[];
}>();

const root = ref<HTMLElement | null>(null);
const active = ref(props.parts[0]?.key ?? '');
const chips = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | undefined;

// The part in the upper third of the screen is the one the map lights.
function watchParts(): void {
  observer?.disconnect();
  if (!root.value || typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver(
    (entries) => {
      const seen = entries.filter((entry) => entry.isIntersecting).map((entry) => (entry.target as HTMLElement).dataset.part!);
      if (seen[0]) active.value = seen[0];
    },
    { rootMargin: '-25% 0px -65% 0px' },
  );
  for (const part of root.value.querySelectorAll('[data-part]')) observer.observe(part);
}
const ready = computed(() => !props.state.loading.value && !props.state.loadError.value);
watch(ready, (now) => (now ? void nextTick(watchParts) : observer?.disconnect()), { immediate: true });
onBeforeUnmount(() => observer?.disconnect());

watch(active, (key) => {
  chips.value?.querySelector(`[data-chip="${key}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});

function go(key: string): void {
  active.value = key;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(`bagian-${key}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

const { record, loading, loadError, saving, dirty, leaving } = props.state;
</script>

<template>
  <div ref="root" class="pe">
    <RouterLink :to="{ name: portalRoute(portal).home }" class="pe-back"><ArrowLeft :size="16" />Halaman {{ PORTAL_SHORT[portal] }}</RouterLink>
    <header class="pe-head">
      <div class="pe-heading">
        <p class="pe-site">{{ PORTAL_INFO[portal].name }}</p>
        <h1>{{ title }}</h1>
        <p class="pe-description">{{ description }}</p>
      </div>
      <ImButton variant="outline" :href="sitePath" target="_blank"><ExternalLink :size="17" />Lihat di situs</ImButton>
    </header>

    <ImNotice v-if="loadError" tone="bad">
      {{ loadError }}
      <ImButton variant="outline" size="sm" @click="state.load">Coba lagi</ImButton>
    </ImNotice>
    <div v-else-if="loading" class="pe-state"><ImSpinner /></div>
    <template v-else>
      <nav ref="chips" class="pe-chips" aria-label="Bagian halaman">
        <button v-for="(part, index) in parts" :key="part.key" type="button" :data-chip="part.key" :class="{ on: active === part.key }" @click="go(part.key)">
          <b>{{ index + 1 }}</b>{{ part.label }}
        </button>
      </nav>

      <div class="pe-grid">
        <nav class="pe-map" aria-label="Peta halaman">
          <p class="pe-map-title">Urutan di situs</p>
          <ol>
            <li v-for="(part, index) in parts" :key="part.key">
              <button type="button" :class="{ on: active === part.key }" :aria-current="active === part.key ? 'location' : undefined" @click="go(part.key)">
                <span>{{ index + 1 }}</span>{{ part.label }}
              </button>
            </li>
          </ol>
        </nav>

        <form class="pe-parts" novalidate @submit.prevent="state.save">
          <slot />
          <div class="pe-bar" :class="{ 'pe-bar--idle': !dirty }">
            <span v-if="dirty" class="pe-dirty">Ada perubahan yang belum disimpan</span>
            <span v-else-if="record?.updatedAt" class="pe-saved">Disimpan {{ dateTimeShort(record.updatedAt) }}</span>
            <span v-else class="pe-saved">Belum ada perubahan</span>
            <ImButton v-if="dirty" variant="outline" @click="state.discard">Batal</ImButton>
            <ImButton type="submit" :loading="saving" :disabled="!dirty">Simpan</ImButton>
          </div>
        </form>
      </div>
    </template>

    <ImDialog :open="leaving !== null" title="Tinggalkan tanpa menyimpan?" size="sm" @close="state.answerLeave(false)">
      <p class="pe-warning">Perubahan yang belum disimpan akan hilang.</p>
      <template #footer>
        <ImButton variant="outline" @click="state.answerLeave(false)">Tetap di sini</ImButton>
        <ImButton variant="danger" @click="state.answerLeave(true)">Tinggalkan</ImButton>
      </template>
    </ImDialog>
  </div>
</template>

<style scoped>
.pe { width: 100%; max-width: 1180px; margin: 0 auto; padding: 32px 40px 48px; }
.pe-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 14px; color: var(--im-mute); font-size: 14px; font-weight: 700; }
.pe-back:hover { color: var(--im-ink); }
.pe-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px 24px; margin-bottom: 26px; }
.pe-heading { min-width: 0; }
.pe-site { margin: 0 0 4px; color: var(--im-ink-2); font-size: 14px; font-weight: 800; }
.pe-head h1 { margin: 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.035em; line-height: 1; }
.pe-description { max-width: 620px; margin: 10px 0 0; color: var(--im-ink-2); font-size: 15.5px; }
.pe-state { display: grid; place-items: center; padding: 56px 0; }

.pe-chips { display: none; }

.pe-grid { display: grid; grid-template-columns: 224px minmax(0, 1fr); gap: 28px; align-items: start; }
.pe-map { position: sticky; top: 24px; padding: 14px; border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-card); }
.pe-map-title { margin: 2px 4px 10px; color: var(--im-mute); font-size: 12px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
.pe-map ol { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
.pe-map button {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 0 10px;
  border-radius: 10px;
  color: var(--im-ink-2);
  font-size: 14px;
  font-weight: 700;
  text-align: left;
}
.pe-map button span { display: grid; flex: none; width: 22px; height: 22px; place-items: center; border-radius: 7px; background: var(--im-paper-2); color: var(--im-mute); font-size: 12px; font-weight: 800; }
.pe-map button:hover { background: var(--im-paper); color: var(--im-ink); }
.pe-map button.on { background: var(--im-plum); color: #fff; }
.pe-map button.on span { background: var(--im-sun); color: var(--im-plum); }

.pe-parts { display: grid; min-width: 0; gap: 16px; }
.pe-bar {
  position: sticky;
  bottom: calc(12px + var(--im-safe-bottom));
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--im-line);
  border-radius: var(--im-radius-l);
  background: var(--im-card);
  box-shadow: var(--im-shadow-pop);
}
.pe-saved { margin-right: auto; color: var(--im-mute); font-size: 13px; }
.pe-dirty { margin-right: auto; color: var(--im-ink); font-size: 14px; font-weight: 800; }
.pe-warning { margin: 0; color: var(--im-ink-2); }

@media (max-width: 1023px) {
  .pe { padding: 22px 16px 24px; }
  .pe-head { margin-bottom: 14px; }
  .pe-head h1 { font-size: 32px; }
  .pe-grid { grid-template-columns: minmax(0, 1fr); }
  .pe-map { display: none; }
  .pe-chips {
    position: sticky;
    top: calc(64px + var(--im-safe-top));
    z-index: 30;
    display: flex;
    gap: 6px;
    margin: 0 -16px 14px;
    padding: 10px 16px;
    overflow-x: auto;
    border-bottom: 1px solid var(--im-line);
    background: var(--im-paper);
    scrollbar-width: none;
  }
  .pe-chips::-webkit-scrollbar { display: none; }
  .pe-chips button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 13px;
    border: 1px solid var(--im-line-strong);
    border-radius: 999px;
    background: var(--im-card);
    color: var(--im-ink-2);
    font-size: 13.5px;
    font-weight: 800;
    white-space: nowrap;
  }
  .pe-chips button b { color: var(--im-faint); }
  .pe-chips button.on { border-color: var(--im-plum); background: var(--im-plum); color: #fff; }
  .pe-chips button.on b { color: var(--im-sun); }
  .pe-bar { bottom: calc(76px + var(--im-safe-bottom)); }
}
@media (max-width: 719px) {
  /* On a phone the bar shows only once there is something to save. */
  .pe-bar--idle { display: none; }
  .pe-saved { display: none; }
  .pe-dirty { font-size: 13px; }
}
</style>
