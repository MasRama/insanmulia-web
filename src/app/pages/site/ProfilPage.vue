<script setup lang="ts">
import { ArrowRight, MapPin, UserRound } from '@lucide/vue';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import PageHead from '../../site/components/PageHead.vue';
import SitePhoto from '../../site/components/SitePhoto.vue';
import { LOGO, pageTitle, portalImage, usePageText, usePortal, useTitle } from '../../site/site';
import { siteRouteName, SITE_PORTAL_NAMES, type SitePortal } from '../../site-map';

/**
 * A portal's profile: its history and description, vision, mission, aims
 * and motto, the head's foreword, and its figures. The Yayasan's also leads
 * to its two schools, PPDB, and its contact page.
 */
const props = defineProps<{ portal: SitePortal }>();
const data = usePortal(() => props.portal);
const settings = computed(() => data.value?.settings);
const text = usePageText(() => props.portal, data);
useTitle(() => pageTitle(props.portal, text('profil.kick')));

const prakataPhoto = computed(() => portalImage(data.value, settings.value?.prakata.photoId));
const stats = computed(() => (settings.value?.stats ?? []).filter((stat) => stat.value));
const hasProfile = computed(() => Boolean(settings.value && (settings.value.profil || settings.value.visi || settings.value.misi.length || settings.value.tujuan.length || settings.value.moto)));
</script>

<template>
  <div class="pp">
    <PageHead
      :kicker="text('profil.kick')"
      :title="text('profil.title')"
      :intro="text('profil.intro') || settings?.tagline || undefined"
      :crumbs="[{ label: 'Beranda', to: { name: siteRouteName(portal, 'home') } }]"
    />

    <section class="s-body">
      <div class="s-wrap">
        <div v-if="data === null" class="s-skeleton pp-skeleton" />
        <div v-else-if="!hasProfile" class="s-empty"><b>Profil sedang disiapkan.</b><span>Sejarah, visi, dan misi akan tampil di sini.</span></div>
        <div v-else class="pp-grid">
          <!-- eslint-disable-next-line vue/no-v-html -- sanitized on save by the content feature -->
          <article v-if="settings?.profil" class="s-card pp-story im-prose" v-html="settings.profil" />
          <aside class="pp-side">
            <div v-if="settings?.visi" class="pp-visi">
              <div class="s-kick">{{ text('profil.visiKick') }}</div>
              <p>{{ settings.visi }}</p>
            </div>
            <div v-if="settings?.misi.length" class="s-card pp-misi">
              <div class="s-kick">{{ text('profil.misiKick') }}</div>
              <ol>
                <li v-for="(line, index) in settings.misi" :key="index"><b>{{ String(index + 1).padStart(2, '0') }}</b><span>{{ line }}</span></li>
              </ol>
            </div>
            <div v-if="settings?.tujuan.length" class="s-card pp-misi">
              <div class="s-kick">{{ text('profil.tujuanKick') }}</div>
              <ol>
                <li v-for="(line, index) in settings.tujuan" :key="index"><b>{{ String(index + 1).padStart(2, '0') }}</b><span>{{ line }}</span></li>
              </ol>
            </div>
            <div v-if="settings?.moto" class="pp-moto">
              <span class="pp-win" aria-hidden="true"><i /><i /><i /></span>
              <div><div class="s-kick">{{ text('profil.motoKick') }}</div><p>{{ settings.moto }}</p></div>
            </div>
            <dl v-if="stats.length" class="pp-stats">
              <div v-for="stat in stats" :key="stat.label + stat.value"><dt>{{ stat.label }}</dt><dd>{{ stat.value }}</dd></div>
            </dl>
          </aside>
        </div>
      </div>
    </section>

    <section v-if="settings?.prakata.body" class="s-sec">
      <div class="s-wrap">
        <div class="pp-head">
          <div class="pp-head-photo">
            <SitePhoto v-if="prakataPhoto" :image="prakataPhoto" :title="settings.prakata.name || 'Sambutan'" sizes="(max-width: 640px) 100vw, 360px" />
            <div v-else class="pp-head-empty"><UserRound :size="44" :stroke-width="1.4" aria-hidden="true" /></div>
          </div>
          <div class="pp-head-text">
            <div class="s-kick">{{ text('profil.prakataKick') }}</div>
            <!-- eslint-disable-next-line vue/no-v-html -- sanitized on save by the content feature -->
            <div class="im-prose pp-prakata" v-html="settings.prakata.body" />
            <p v-if="settings.prakata.name" class="pp-sign"><b>{{ settings.prakata.name }}</b><span v-if="settings.prakata.role">{{ settings.prakata.role }}</span></p>
          </div>
        </div>
      </div>
    </section>

    <section v-if="portal === 'yayasan'" class="s-sec">
      <div class="s-wrap">
        <div class="s-head"><div><div class="s-kick">{{ text('profil.schoolsKick') }}</div><h2 class="s-h2">{{ text('profil.schoolsTitle') }}</h2></div></div>
        <div class="pp-links">
          <RouterLink v-for="school in (['paud', 'sd'] as const)" :key="school" :to="{ name: siteRouteName(school, 'home') }" class="s-tile" :class="school === 'sd' ? 'pp-sd' : 'pp-paud'">
            <img class="pp-logo" :src="LOGO[school]" alt="" width="64" height="64" loading="lazy" />
            <div><h3>{{ SITE_PORTAL_NAMES[school].name }}</h3><p>{{ school === 'paud' ? 'KB, TK A, dan TK B' : 'Kelas 1 sampai 6' }}</p></div>
          </RouterLink>
          <RouterLink :to="{ name: siteRouteName('yayasan', 'ppdb') }" class="s-tile s-tile--sun">
            <span class="pp-num" aria-hidden="true"><ArrowRight :size="30" /></span>
            <div><h3>{{ text('profil.ppdbTitle') }}</h3><p>{{ text('profil.ppdbText') }}</p></div>
          </RouterLink>
          <RouterLink :to="{ name: siteRouteName('yayasan', 'kontak') }" class="s-tile s-tile--ink">
            <span class="pp-num" aria-hidden="true"><MapPin :size="30" /></span>
            <div><h3>{{ text('profil.kontakTitle') }}</h3><p>{{ text('profil.kontakText') }}</p></div>
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pp-skeleton { height: 420px; }
.pp-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); align-items: start; gap: 24px; }
.pp-story { font-size: 17.5px; }
.pp-side { display: grid; gap: 20px; }
.pp-grid > .pp-side:only-child { grid-column: span 2; grid-template-columns: 1fr 1fr; }
.pp-visi { padding: 36px; border-radius: 28px; background: var(--im-ink); color: #fff; }
.pp-visi .s-kick { color: var(--im-sun); }
.pp-visi p { margin: 14px 0 0; font-family: var(--im-display); font-size: 28px; font-weight: 800; letter-spacing: -.025em; line-height: 1.15; }
.pp-misi ol { display: grid; gap: 16px; margin: 16px 0 0; padding: 0; list-style: none; }
.pp-misi li { display: flex; gap: 14px; font-size: 15.5px; font-weight: 600; line-height: 1.45; }
.pp-misi li b { flex: none; color: var(--acc); font-family: var(--im-display); font-size: 20px; font-weight: 800; line-height: 1.1; }
.pp-stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 0; }
.pp-stats div { display: flex; flex-direction: column-reverse; padding: 20px; border-radius: 20px; background: var(--acc); color: #fff; }
.pp-stats dd { margin: 0; font-family: var(--im-display); font-size: 32px; font-weight: 800; letter-spacing: -.03em; line-height: 1; }
.pp-stats dt { margin-top: 6px; font-size: 13.5px; font-weight: 600; opacity: .85; }

.pp-head { display: grid; grid-template-columns: 360px 1fr; overflow: hidden; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.pp-head-photo { min-height: 420px; background: var(--im-paper-2); }
.pp-head-empty { display: grid; height: 100%; place-items: center; color: var(--im-mute); }
.pp-head-text { padding: 48px 52px; }
.pp-prakata { margin-top: 18px; font-size: 17px; }
.pp-sign { margin: 26px 0 0; padding-top: 18px; border-top: 1px solid var(--im-line); }
.pp-sign b { display: block; font-size: 17px; font-weight: 800; }
.pp-sign span { color: var(--im-mute); font-size: 14.5px; }

.pp-links { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 260px; gap: 20px; }
.pp-sd { background: var(--im-sd); }
.pp-paud { background: var(--im-paud); }
.pp-logo { display: block; width: 64px; height: 64px; margin-bottom: auto; }
.pp-num { margin-bottom: auto; font-family: var(--im-display); font-size: 56px; font-weight: 800; letter-spacing: -.05em; line-height: .9; }
.s-tile--ink .pp-num { color: var(--im-sun); }
.pp-moto { display: flex; align-items: flex-start; gap: 18px; padding: 28px; border-radius: 28px; background: var(--im-plum); color: #fff; }
.pp-moto .s-kick { color: var(--im-sun); }
.pp-moto p { margin: 8px 0 0; font-family: var(--im-display); font-size: 24px; font-weight: 800; letter-spacing: -.02em; line-height: 1.12; }
.pp-win { display: flex; flex: none; gap: 5px; margin-top: 2px; }
.pp-win i { display: block; width: 13px; height: 17px; border-radius: 3px 3px 2px 2px; }
.pp-win i:nth-child(1) { background: var(--im-sky); }
.pp-win i:nth-child(2) { background: var(--im-lime); }
.pp-win i:nth-child(3) { background: var(--im-sun); }

@media (max-width: 960px) {
  .pp-grid, .pp-head { grid-template-columns: minmax(0, 1fr); }
  .pp-grid > .pp-side:only-child { grid-column: auto; grid-template-columns: minmax(0, 1fr); }
  .pp-head-photo { min-height: 340px; }
  .pp-links { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .pp-story { font-size: 16px; }
  .pp-visi { padding: 26px 22px; border-radius: 24px; }
  .pp-visi p { font-size: 23px; }
  .pp-head { border-radius: 24px; }
  .pp-head-photo { min-height: 280px; }
  .pp-head-text { padding: 26px 22px; }
  .pp-prakata { font-size: 15.5px; }
  .pp-links { grid-auto-rows: 190px; gap: 12px; }
  .pp-logo { width: 48px; height: 48px; }
  .pp-num { font-size: 42px; }
}
</style>
