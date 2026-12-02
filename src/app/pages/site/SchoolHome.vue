<script setup lang="ts">
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, LayoutGrid, Trophy, UserRound } from '@lucide/vue';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import AgendaPanel from '../../site/components/AgendaPanel.vue';
import FaqList from '../../site/components/FaqList.vue';
import NewsCard from '../../site/components/NewsCard.vue';
import PpdbBlock from '../../site/components/PpdbBlock.vue';
import ProfileVideo from '../../site/components/ProfileVideo.vue';
import SiteHero from '../../site/components/SiteHero.vue';
import SitePhoto from '../../site/components/SitePhoto.vue';
import { heroFallback } from '../../../features/content/web';
import { LOGO, pageTitle, portalImage, useEntries, useHome, usePortal, useTitle, whatsappLink } from '../../site/site';
import { entryPath, siteRouteName, SITE_PORTAL_NAMES } from '../../site-map';

/**
 * A school's portal home: the hero in the school's colour with its vision,
 * the profile video, the head's foreword with the mission, the school's aims
 * and motto, the learning programmes, self-development, news beside the
 * agenda, achievements, questions, and PPDB. A section with nothing written
 * or published stays out. Every heading is a home page text the school can
 * rewrite, and every section but the hero can be taken off.
 */
const props = defineProps<{ portal: 'sd' | 'paud' }>();
const data = usePortal(() => props.portal);
const settings = computed(() => data.value?.settings);
const { text, shown } = useHome(() => props.portal, data);
const names = computed(() => SITE_PORTAL_NAMES[props.portal]);
useTitle(() => pageTitle(props.portal, null, settings.value));

const list = (type: 'berita' | 'agenda' | 'program' | 'pengembangan' | 'prestasi' | 'faq', limit: number, upcoming = false) =>
  useEntries(() => ({ portal: props.portal, type, query: { limit, upcoming } }));
const news = list('berita', 3);
const agenda = list('agenda', 3, true);
const programs = list('program', 3);
const activities = list('pengembangan', 3);
const achievements = list('prestasi', 4);
const faq = list('faq', 4);

const route = (key: string) => ({ name: siteRouteName(props.portal, key) });
const entry = (type: string, slug: string) => entryPath(props.portal, type, slug) ?? `/${props.portal}`;

const DEFAULTS = {
  sd: {
    stats: [
      { value: 'Kelas 1–6', label: 'SD Islam Terpadu' },
      { value: 'Tahfidz', label: "Hafalan Al-Qur'an" },
    ],
  },
  paud: {
    stats: [
      { value: 'KB', label: 'Usia 2–4 tahun' },
      { value: 'TK A–B', label: 'Usia 4–6 tahun' },
      { value: 'Juz 30', label: 'Hafalan sejak dini' },
    ],
  },
} as const;

const hero = computed(() => heroFallback(props.portal));
const stats = computed(() => {
  const own = settings.value?.stats.filter((stat) => stat.value) ?? [];
  if (own.length) return own;
  const base = [...DEFAULTS[props.portal].stats];
  return settings.value?.accreditation ? [{ value: settings.value.accreditation, label: 'Akreditasi' }, ...base.slice(0, 2)] : base;
});

const prakataPhoto = computed(() => portalImage(data.value, settings.value?.prakata.photoId));
// Without the head's words, name or photo, the card carries the mission alone.
const hasPrakata = computed(() => Boolean(settings.value && (settings.value.prakata.body || settings.value.prakata.name || prakataPhoto.value)));
const misi = computed(() => settings.value?.misi ?? []);
const tujuan = computed(() => settings.value?.tujuan ?? []);

const PROGRAM_ICONS = [LayoutGrid, CalendarDays, BookOpen];
const whatsapp = computed(() =>
  settings.value?.contact.whatsapp ? whatsappLink(settings.value.contact.whatsapp, `Assalamualaikum, saya ingin bertanya tentang ${names.value.name}.`) : null,
);
</script>

<template>
  <div class="sh">
    <SiteHero
      :title="settings?.heroTitle || hero.title"
      :intro="settings?.heroIntro || hero.intro"
      :stats="stats"
      :image="portalImage(data, settings?.heroImageId)"
      :cover-title="names.short"
      accent
    >
      <template #actions>
        <RouterLink :to="{ name: siteRouteName('yayasan', `ppdb-${portal}`) }" class="s-btn s-btn--sun">{{ text('hero.primary') }} <ArrowRight :size="17" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        <RouterLink :to="route('profil')" class="s-btn s-btn--ghost">{{ text('hero.secondary') }}</RouterLink>
      </template>
      <template #card>
        <RouterLink :to="route('profil')" class="sh-card">
          <span class="sh-card-logo"><img :src="LOGO[portal]" alt="" width="64" height="64" /></span>
          <span><small>{{ text('hero.cardLabel') }}</small><b>{{ settings?.visi || settings?.tagline || "Generasi cerdas, kreatif, dan mandiri berbasis Al-Qur'an." }}</b></span>
        </RouterLink>
      </template>
    </SiteHero>

    <ProfileVideo
      v-if="settings && shown('video')"
      :url="settings.video.url"
      :poster="portalImage(data, settings.video.posterId)"
      :kick="text('video.kick')"
      :title="text('video.title')"
      :lead="text('video.lead')"
    />

    <section v-if="settings && shown('prakata') && (settings.prakata.body || misi.length)" class="s-sec">
      <div class="s-wrap">
        <div class="sh-head" :class="{ 'sh-head--misi': !hasPrakata }">
          <div v-if="hasPrakata" class="sh-head-photo">
            <SitePhoto v-if="prakataPhoto" :image="prakataPhoto" :title="settings.prakata.name || 'Kepala sekolah'" sizes="(max-width: 640px) 100vw, 400px" />
            <div v-else class="sh-head-empty"><UserRound :size="44" :stroke-width="1.4" aria-hidden="true" /></div>
            <div v-if="settings.prakata.name" class="sh-who"><b>{{ settings.prakata.name }}</b><span>{{ settings.prakata.role || `Kepala ${names.name}` }}</span></div>
          </div>
          <div class="sh-head-text">
            <template v-if="hasPrakata">
              <div class="s-kick">{{ text('prakata.kick') }}</div>
              <h2>{{ text('prakata.title') }}</h2>
            </template>
            <template v-else>
              <div class="s-kick">{{ text('prakata.misiKick') }}</div>
              <h2>{{ text('prakata.misiAlt') }}</h2>
            </template>
            <!-- eslint-disable-next-line vue/no-v-html -- sanitized on save by the content feature -->
            <div v-if="settings.prakata.body" class="sh-prakata im-prose" v-html="settings.prakata.body" />
            <div v-if="misi.length" class="sh-misi">
              <h3 v-if="hasPrakata">{{ text('prakata.misiTitle') }}</h3>
              <ol>
                <li v-for="(line, index) in misi" :key="index"><b>{{ String(index + 1).padStart(2, '0') }}</b>{{ line }}</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="settings && shown('tujuan') && (tujuan.length || settings.moto)" class="s-sec">
      <div class="s-wrap">
        <div class="sh-aim" :class="{ 'sh-aim--moto': !tujuan.length }">
          <div class="sh-aim-l">
            <span class="sh-win" aria-hidden="true"><i /><i /><i /></span>
            <div class="s-kick">{{ text('tujuan.motoKick') }}</div>
            <p class="sh-moto">{{ settings.moto || names.name }}</p>
          </div>
          <div v-if="tujuan.length" class="sh-aim-r">
            <div class="s-kick">{{ text('tujuan.kick') }}</div>
            <h2 class="sh-aim-h">{{ text('tujuan.title') }}</h2>
            <ol class="sh-tujuan">
              <li v-for="(line, index) in tujuan" :key="index"><span class="sh-tujuan-n" :class="`sh-tujuan-n--${index % 4}`">{{ index + 1 }}</span><span>{{ line }}</span></li>
            </ol>
          </div>
        </div>
      </div>
    </section>

    <section v-if="shown('program') && programs.page.value?.items.length" class="s-sec">
      <div class="s-wrap">
        <div class="s-head">
          <div><div class="s-kick">{{ text('program.kick') }}</div><h2 class="s-h2">{{ text('program.title') }}</h2></div>
          <RouterLink :to="route('program')" class="s-more">Semua program <ArrowRight :size="16" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        </div>
        <div class="sh-aka" :class="`sh-aka--${programs.page.value.items.length}`">
          <RouterLink
            v-for="(item, index) in programs.page.value.items"
            :key="item.id"
            :to="entry('program', item.slug)"
            class="s-tile"
            :class="index === 0 ? (item.image ? 's-tile--photo sh-aka-main' : 's-tile--acc sh-aka-main') : index === 1 ? 's-tile--white' : 's-tile--sun'"
          >
            <template v-if="index === 0">
              <div v-if="item.image" class="s-tile-bg"><SitePhoto :image="item.image" :title="item.title" sizes="(max-width: 640px) 100vw, 40vw" /></div>
              <span class="s-tile-arrow" aria-hidden="true"><ArrowUpRight :size="20" /></span>
            </template>
            <span v-else class="s-tile-icon" aria-hidden="true"><component :is="PROGRAM_ICONS[index]" :size="24" /></span>
            <div><h3>{{ item.title }}</h3><p v-if="item.summary">{{ item.summary }}</p></div>
          </RouterLink>
        </div>
      </div>
    </section>

    <section v-if="shown('pengembangan') && activities.page.value?.items.length" class="s-sec">
      <div class="s-wrap">
        <div class="s-head">
          <div><div class="s-kick">{{ text('pengembangan.kick') }}</div><h2 class="s-h2">{{ text('pengembangan.title') }}</h2></div>
          <RouterLink :to="route('pengembangan')" class="s-more">Semua kegiatan <ArrowRight :size="16" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        </div>
        <div class="sh-eks" :class="`sh-eks--${activities.page.value.items.length}`">
          <RouterLink v-for="(item, index) in activities.page.value.items" :key="item.id" :to="entry('pengembangan', item.slug)" class="s-tile s-tile--photo" :class="{ 's-tile--cover': !item.image }">
            <div class="s-tile-bg"><SitePhoto :image="item.image" :title="item.title" :tone="index % 2 ? 'ink' : portal" scale="m" :sizes="index === 0 ? '(max-width: 640px) 100vw, 45vw' : '(max-width: 640px) 50vw, 28vw'" /></div>
            <span class="s-tile-arrow" aria-hidden="true"><ArrowUpRight :size="20" /></span>
            <div v-if="item.image"><h3>{{ item.title }}</h3><p v-if="item.summary">{{ item.summary }}</p></div>
          </RouterLink>
        </div>
      </div>
    </section>

    <section v-if="shown('news')" class="s-sec">
      <div class="s-wrap">
        <div class="s-head">
          <div><div class="s-kick">{{ text('news.kick') }}</div><h2 class="s-h2">{{ text('news.title') }}</h2></div>
          <RouterLink :to="route('berita')" class="s-more">Semua berita <ArrowRight :size="16" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        </div>
        <div class="sh-news" :style="{ '--news': news.page.value?.items.length || 3 }">
          <template v-if="news.page.value">
            <NewsCard v-for="item in news.page.value.items" :key="item.id" :entry="item" />
            <div v-if="news.page.value.items.length === 0" class="s-empty sh-news-empty"><b>Belum ada berita.</b><span>Kabar kegiatan siswa akan tampil di sini.</span></div>
          </template>
          <template v-else><div v-for="index in 3" :key="index" class="s-skeleton sh-news-skeleton" /></template>
          <AgendaPanel :items="agenda.page.value?.items ?? []" />
        </div>
      </div>
    </section>

    <section v-if="shown('prestasi') && achievements.page.value?.items.length" class="s-sec">
      <div class="s-wrap">
        <div class="sh-pres">
          <div class="sh-pres-head">
            <div><div class="s-kick">{{ text('prestasi.kick') }}</div><h3>{{ text('prestasi.title') }}</h3></div>
            <RouterLink :to="route('prestasi')" class="s-btn s-btn--sun s-btn--sm">Semua prestasi <ArrowRight :size="17" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
          </div>
          <div class="sh-pres-list">
            <div v-for="item in achievements.page.value.items" :key="item.id" class="sh-pr">
              <span class="sh-medal" aria-hidden="true"><Trophy :size="22" /></span>
              <span class="sh-pr-text"><b>{{ item.title }}</b><span>{{ [item.fields.student, item.fields.level].filter(Boolean).join(' · ') }}</span></span>
              <span v-if="item.date" class="sh-yr">{{ item.date.slice(0, 4) }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="shown('faq') && faq.page.value?.items.length" class="s-sec">
      <div class="s-wrap">
        <div class="sh-faq">
          <div>
            <div class="s-kick">{{ text('faq.kick') }}</div>
            <h2 class="s-h2">{{ text('faq.title') }}</h2>
            <p v-if="text('faq.lead')" class="s-lead">{{ text('faq.lead') }}</p>
            <div class="sh-faq-go">
              <a v-if="whatsapp" :href="whatsapp" target="_blank" rel="noopener noreferrer" class="s-btn s-btn--ink">Tanya lewat WhatsApp <ArrowRight :size="17" :stroke-width="2.3" aria-hidden="true" /></a>
              <RouterLink :to="route('faq')" class="s-btn s-btn--line">Semua pertanyaan</RouterLink>
            </div>
          </div>
          <FaqList :items="faq.page.value.items" />
        </div>
      </div>
    </section>

    <PpdbBlock v-if="shown('ppdb')" :portal="portal" :kick="text('ppdb.kick')" :title="text('ppdb.title')" :text="text('ppdb.text')" :whatsapp="whatsapp" />
  </div>
</template>

<style scoped>
.sh-card { position: absolute; bottom: 44px; left: -58px; display: flex; width: 320px; align-items: center; gap: 16px; padding: 20px 22px; border-radius: 20px; background: var(--im-plum); color: #fff; }
.sh-card-logo { display: block; width: 64px; height: 64px; flex: none; }
.sh-card-logo img { width: 100%; height: 100%; object-fit: contain; }
.sh-card small { display: block; font-size: 11.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; opacity: .85; }
.sh-card b { display: block; margin-top: 4px; font-family: var(--im-display); font-size: 19px; font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }

.sh-head { display: grid; grid-template-columns: 400px 1fr; overflow: hidden; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.sh-head-photo { position: relative; min-height: 480px; background: var(--im-paper-2); }
.sh-head--misi { grid-template-columns: minmax(0, 1fr); }
.sh-head--misi .sh-misi { margin-top: 0; }
.sh-head--misi .sh-misi ol { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 0; }
.sh-head-empty { display: grid; height: 100%; place-items: center; color: var(--im-mute); }
.sh-who { position: absolute; right: 18px; bottom: 18px; left: 18px; padding: 16px 18px; border-radius: 16px; background: var(--im-plum); color: #fff; }
.sh-who b { display: block; font-size: 17px; font-weight: 800; }
.sh-who span { color: rgba(255, 255, 255, .65); font-size: 13.5px; }
.sh-head-text { display: flex; flex-direction: column; padding: 48px 52px; }
.sh-head-text h2 { margin: 14px 0 0; font-family: var(--im-display); font-size: 44px; font-weight: 800; letter-spacing: -.035em; line-height: 1; }
.sh-prakata { max-width: 640px; margin-top: 18px; padding-left: 16px; border-left: 3px solid var(--acc); color: var(--im-ink-2); font-size: 17px; }
.sh-misi { margin-top: auto; padding-top: 34px; }
.sh-misi h3 { margin: 0; color: var(--im-mute); font-size: 12.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.sh-misi ol { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; margin: 14px 0 0; padding: 0; list-style: none; }
.sh-misi li { padding-top: 14px; border-top: 2px solid var(--im-ink); font-size: 15px; font-weight: 600; line-height: 1.45; }
.sh-misi li b { display: block; margin-bottom: 8px; color: var(--acc); font-family: var(--im-display); font-size: 28px; font-weight: 800; letter-spacing: -.03em; line-height: 1; }

.sh-aka { display: grid; grid-template-columns: 1.25fr 1fr 1fr; grid-template-rows: 300px; gap: 20px; }
.sh-aka--1 { grid-template-columns: 1fr; }
.sh-aka--2 { grid-template-columns: 1.25fr 1fr; }

.sh-eks { display: grid; height: 440px; grid-template-columns: 1.4fr 1fr 1fr; gap: 20px; }
.sh-eks--1 { grid-template-columns: 1fr; }
.sh-eks--2 { grid-template-columns: 1.4fr 1fr; }

.sh-aim { display: grid; grid-template-columns: 400px 1fr; overflow: hidden; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.sh-aim--moto { grid-template-columns: 1fr; }
.sh-aim-l { display: flex; flex-direction: column; padding: 44px 40px; background: var(--im-plum); color: #fff; }
.sh-aim-l .s-kick { margin-top: auto; padding-top: 48px; color: var(--im-sun); }
.sh-win { display: flex; gap: 8px; }
.sh-win i { display: block; width: 26px; height: 34px; border-radius: 6px 6px 4px 4px; }
.sh-win i:nth-child(1) { background: var(--im-sky); }
.sh-win i:nth-child(2) { background: var(--im-lime); }
.sh-win i:nth-child(3) { background: var(--im-sun); }
.sh-moto { margin: 12px 0 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.02em; line-height: 1.08; }
.sh-aim-r { padding: 44px 48px; }
.sh-aim-h { margin: 12px 0 0; font-family: var(--im-display); font-size: 34px; font-weight: 800; letter-spacing: -.02em; line-height: 1.05; }
.sh-tujuan { display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; margin: 22px 0 0; padding: 0; list-style: none; }
.sh-tujuan li { display: flex; align-items: flex-start; gap: 16px; padding: 18px 0; border-top: 1px solid var(--im-line); font-size: 16px; font-weight: 600; line-height: 1.5; }
.sh-tujuan-n { display: grid; width: 36px; height: 36px; flex: none; place-items: center; border-radius: 11px; font-family: var(--im-display); font-size: 18px; font-weight: 800; }
.sh-tujuan-n--0 { background: var(--im-sky); color: #fff; }
.sh-tujuan-n--1 { background: var(--im-lime); color: var(--im-ink); }
.sh-tujuan-n--2 { background: var(--im-sun); color: var(--im-ink); }
.sh-tujuan-n--3 { background: var(--acc); color: #fff; }

/* One to three cards share the room left of the agenda, so it keeps its width. */
.sh-news { display: grid; grid-template-columns: repeat(var(--news, 3), minmax(0, 1fr)) 380px; gap: 20px; }
.sh-news-empty { grid-column: span 3; align-content: center; }
.sh-news-skeleton { min-height: 360px; }

.sh-pres { padding: 40px; border-radius: 28px; background: var(--im-ink); color: #fff; }
.sh-pres-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.sh-pres h3 { margin: 12px 0 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.025em; line-height: 1; }
.sh-pres-list { display: grid; grid-template-columns: 1fr 1fr; gap: 0 40px; margin-top: 22px; }
.sh-pr { display: flex; align-items: center; gap: 16px; padding: 18px 0; border-top: 1px solid rgba(255, 255, 255, .12); }
.sh-medal { display: grid; width: 48px; height: 48px; flex: none; place-items: center; border-radius: 14px; background: var(--acc); }
.sh-pr-text { min-width: 0; }
.sh-pr-text b { display: block; font-size: 16px; font-weight: 700; }
.sh-pr-text span { color: rgba(255, 255, 255, .6); font-size: 13.5px; }
.sh-yr { margin-left: auto; color: rgba(255, 255, 255, .6); font-size: 13px; font-weight: 700; }

.sh-faq { display: grid; grid-template-columns: 1fr 1.5fr; gap: 48px; }
.sh-faq-go { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }

@media (max-width: 1100px) {
  .sh-news { grid-template-columns: 1fr 1fr; }
  .sh-news-empty, .sh-news > .s-agenda { grid-column: span 2; }
  .sh-head { grid-template-columns: 320px 1fr; }
  .sh-misi ol, .sh-head--misi .sh-misi ol { grid-template-columns: 1fr 1fr; }
  .sh-head--misi { grid-template-columns: minmax(0, 1fr); }
  .sh-pres-list { grid-template-columns: 1fr; }
}
@media (max-width: 960px) {
  .sh-card { right: 28px; bottom: 28px; left: 28px; width: auto; }
  .sh-head, .sh-aim, .sh-faq { grid-template-columns: 1fr; }
  .sh-aim-l .s-kick { padding-top: 32px; }
  .sh-head-photo { min-height: 380px; }
  .sh-faq { gap: 28px; }
}
@media (max-width: 640px) {
  .sh-card { right: 22px; bottom: 22px; left: 22px; padding: 14px 16px; border-radius: 16px; }
  .sh-card-logo { width: 48px; height: 48px; }
  .sh-card b { font-size: 16px; }
  .sh-head { border-radius: 24px; }
  .sh-head-photo { min-height: 300px; }
  .sh-head-text { padding: 28px 22px; }
  .sh-head-text h2 { font-size: 30px; }
  .sh-prakata { font-size: 15px; }
  .sh-misi ol, .sh-head--misi .sh-misi ol { grid-template-columns: 1fr; gap: 16px; }
  .sh-aka, .sh-aka--2 { grid-template-columns: 1fr 1fr; grid-template-rows: 260px 180px; gap: 12px; }
  .sh-aka--1 { grid-template-rows: 260px; }
  .sh-aka .sh-aka-main { grid-column: span 2; }
  .sh-aka .s-tile:not(.sh-aka-main) p { display: none; }
  .sh-eks, .sh-eks--2 { height: auto; grid-template-columns: 1fr 1fr; grid-template-rows: 260px 170px; gap: 12px; }
  .sh-eks--1 { grid-template-rows: 260px; }
  .sh-eks .s-tile:first-child { grid-column: span 2; }
  .sh-eks--2 .s-tile:nth-child(2) { grid-column: span 2; }
  .sh-eks .s-tile p { font-size: 12.5px; }
  .sh-aim { border-radius: 24px; }
  .sh-aim-l { padding: 28px 22px; }
  .sh-win i { width: 20px; height: 26px; }
  .sh-moto { font-size: 28px; }
  .sh-aim-r { padding: 26px 22px 14px; }
  .sh-aim-h { font-size: 26px; }
  .sh-tujuan { grid-template-columns: 1fr; }
  .sh-tujuan li { gap: 14px; padding: 14px 0; font-size: 15px; }
  .sh-news { grid-template-columns: 1fr; gap: 14px; }
  .sh-news-empty, .sh-news > .s-agenda { grid-column: auto; }
  .sh-news-skeleton { min-height: 118px; }
  .sh-pres { padding: 26px 22px; border-radius: 24px; }
  .sh-pres-head { flex-direction: column; align-items: flex-start; }
  .sh-pres h3 { font-size: 30px; }
  .sh-pres-list { grid-template-columns: 1fr; }
  .sh-yr { display: none; }
  .sh-faq { gap: 20px; }
}
</style>
