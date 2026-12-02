<script setup lang="ts">
import { ArrowRight, ArrowUpRight, CalendarDays, FileDown, Play, Trophy, UsersRound } from '@lucide/vue';
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { createPpdbFormClient } from '../../../features/ppdb/web';
import AgendaPanel from '../../site/components/AgendaPanel.vue';
import NewsCard from '../../site/components/NewsCard.vue';
import PpdbBlock from '../../site/components/PpdbBlock.vue';
import ProfileVideo from '../../site/components/ProfileVideo.vue';
import SiteHero from '../../site/components/SiteHero.vue';
import SitePhoto from '../../site/components/SitePhoto.vue';
import { heroFallback } from '../../../features/content/web';
import { LOGO, portalImage, useEntries, useHome, usePortal, useTitle, videoThumb, whatsappLink } from '../../site/site';
import { siteRouteName } from '../../site-map';

/**
 * The Yayasan home: the hero with the motto, the profile video, the two
 * schools, the vision and mission, the ways into the site, the latest news
 * beside the agenda, the gallery, and PPDB. Where the Yayasan has not written
 * its own vision and mission yet, the schools' are shown; failing that, the
 * text the foundation announced for PPDB. Every heading is a home page text
 * the Yayasan can rewrite, and every section but the hero can be taken off.
 */
const yayasan = usePortal(() => 'yayasan');
const sd = usePortal(() => 'sd');
const paud = usePortal(() => 'paud');
const settings = computed(() => yayasan.value?.settings);
const { text, shown } = useHome(() => 'yayasan', yayasan);
const hero = heroFallback('yayasan');
useTitle(() => 'Insan Mulia | Yayasan Pendidikan Islam Terpadu Insan Mulia');

const news = useEntries(() => ({ portal: 'yayasan', type: 'berita', query: { limit: 3 } }));
const agenda = useEntries(() => ({ portal: 'yayasan', type: 'agenda', query: { limit: 3, upcoming: true } }));
const gallery = useEntries(() => ({ portal: 'yayasan', type: 'galeri', query: { limit: 4 } }));
const facilities = useEntries(() => ({ portal: 'yayasan', type: 'fasilitas', query: { limit: 1 } }));

// The season the PPDB announcement is for, shown on the hero's button.
const season = ref('');
onMounted(async () => {
  const result = await createPpdbFormClient().open();
  if (result.ok) season.value = result.form.academicYear;
});

const route = (key: string, portal: 'yayasan' | 'sd' | 'paud' = 'yayasan') => ({ name: siteRouteName(portal, key) });

const stats = computed(() => {
  const own = settings.value?.stats.filter((stat) => stat.value) ?? [];
  if (own.length) return own;
  const base = [
    { value: 'PAUD', label: 'KB, TK A, TK B' },
    { value: 'SDIT', label: 'Kelas 1 sampai 6' },
    { value: 'Juz 30', label: 'Hafalan sejak dini' },
  ];
  return settings.value?.accreditation ? [...base.slice(0, 2), { value: settings.value.accreditation, label: 'Terakreditasi' }] : base;
});

const schools = computed(() =>
  (
    [
      { portal: 'sd', data: sd.value, name: 'SDIT Insan Mulia', tag: "Sekolah dasar Islam terpadu berbasis Al-Qur'an untuk kelas 1 sampai 6." },
      { portal: 'paud', data: paud.value, name: 'PAUD Insan Mulia', tag: 'Kelompok Bermain dan TK untuk usia 2 sampai 6 tahun, belajar sambil bermain.' },
    ] as const
  ).map((school) => ({
    ...school,
    tagline: school.data?.settings.tagline || school.tag,
    chips: ['Program belajar', 'Pengembangan diri', 'Prestasi', 'Tanya jawab'],
    image: portalImage(school.data, school.data?.settings.heroImageId),
  })),
);

const FALLBACK = {
  visi: "Mewujudkan generasi cerdas, kreatif dan mandiri melalui pembelajaran berbasis Al-Qur'an dan ramah lingkungan.",
  misi: [
    'Mewujudkan lingkungan bermain dan belajar yang ramah lingkungan.',
    "Mewujudkan pembelajaran berbasis Al-Qur'an.",
    'Memanfaatkan dan melengkapi sarana untuk mendukung pembelajaran.',
    'Mewujudkan pembelajaran yang kreatif dan inovatif.',
  ],
  moto: "Profesional, syar'i, dan biaya terjangkau.",
};
// The Yayasan's own words first, then a school's, then the announced text.
const pick = <T,>(read: (data: typeof yayasan.value) => T | undefined, empty: (value: T) => boolean, fallback: T): T => {
  for (const data of [yayasan.value, paud.value, sd.value]) {
    const value = read(data);
    if (value !== undefined && !empty(value)) return value;
  }
  return fallback;
};
const visi = computed(() => pick((data) => data?.settings.visi, (value) => value === '', FALLBACK.visi));
const misi = computed(() => pick((data) => data?.settings.misi, (value) => value.length === 0, FALLBACK.misi));
const moto = computed(() => pick((data) => data?.settings.moto, (value) => value === '', FALLBACK.moto));
const whatsapp = computed(() => (settings.value?.contact.whatsapp ? whatsappLink(settings.value.contact.whatsapp, 'Assalamualaikum, saya ingin bertanya tentang PPDB Insan Mulia.') : null));
</script>

<template>
  <div class="yh">
    <SiteHero
      :title="settings?.heroTitle || hero.title"
      :intro="settings?.heroIntro || hero.intro"
      :stats="stats"
      :image="portalImage(yayasan, settings?.heroImageId)"
      cover-title="Insan Mulia"
    >
      <template #actions>
        <RouterLink :to="route('ppdb')" class="s-btn s-btn--sun">{{ text('hero.primary') }}{{ season ? ` ${season}` : '' }} <ArrowRight :size="17" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        <RouterLink :to="route('profil')" class="s-btn s-btn--ghost">{{ text('hero.secondary') }}</RouterLink>
      </template>
      <template #card>
        <div class="yh-moto">
          <span class="yh-moto-win" aria-hidden="true"><i /><i /><i /></span>
          <span class="yh-moto-k">{{ text('hero.cardLabel') }}</span>
          <span class="yh-moto-t">{{ moto }}</span>
        </div>
      </template>
    </SiteHero>

    <ProfileVideo
      v-if="settings && shown('video')"
      :url="settings.video.url"
      :poster="portalImage(yayasan, settings.video.posterId)"
      :kick="text('video.kick')"
      :title="text('video.title')"
      :lead="text('video.lead')"
    />

    <section v-if="shown('schools')" class="s-sec">
      <div class="s-wrap">
        <div class="s-head">
          <div><div class="s-kick">{{ text('schools.kick') }}</div><h2 class="s-h2">{{ text('schools.title') }}</h2></div>
          <p class="s-lead yh-lead">{{ text('schools.lead') }}</p>
        </div>
        <div class="yh-portals">
          <article v-for="school in schools" :key="school.portal" class="yh-portal" :class="`yh-portal--${school.portal}`">
            <div class="yh-portal-in">
              <span class="yh-portal-logo"><img :src="LOGO[school.portal]" alt="" width="72" height="72" loading="lazy" /></span>
              <p class="yh-portal-level">{{ school.portal === 'sd' ? 'Sekolah dasar' : 'Pendidikan anak usia dini' }}</p>
              <h3>{{ school.name }}</h3>
              <p class="yh-portal-tag">{{ school.tagline }}</p>
              <ul class="yh-chips"><li v-for="chip in school.chips" :key="chip">{{ chip }}</li></ul>
              <RouterLink :to="route('home', school.portal)" class="s-btn s-btn--wh s-btn--sm yh-portal-go">
                Masuk portal {{ school.portal.toUpperCase() }} <ArrowRight :size="17" :stroke-width="2.3" aria-hidden="true" />
              </RouterLink>
            </div>
            <div class="yh-portal-pic"><div><SitePhoto :image="school.image" :title="school.name" :tone="school.portal === 'sd' ? 'plum' : 'ink'" sizes="230px" /></div></div>
          </article>
        </div>
      </div>
    </section>

    <section v-if="shown('visimisi')" class="s-sec">
      <div class="s-wrap">
        <div class="yh-vm">
          <div class="yh-vm-l">
            <div class="s-kick yh-sun">{{ text('visimisi.visiKick') }}</div>
            <p class="yh-visi">{{ visi }}</p>
            <div class="yh-vm-go"><RouterLink :to="route('profil')" class="s-btn s-btn--sun s-btn--sm">{{ text('visimisi.button') }} <ArrowRight :size="17" :stroke-width="2.3" aria-hidden="true" /></RouterLink></div>
          </div>
          <div class="yh-vm-r">
            <div class="s-kick">{{ text('visimisi.misiKick') }}</div>
            <ol class="yh-misi">
              <li v-for="(item, index) in misi" :key="item"><span class="yh-misi-n" :class="`yh-misi-n--${index % 4}`">{{ index + 1 }}</span><span>{{ item }}</span></li>
            </ol>
          </div>
        </div>
      </div>
    </section>

    <section v-if="shown('about')" class="s-sec">
      <div class="s-wrap">
        <div class="s-head">
          <div><div class="s-kick">{{ text('about.kick') }}</div><h2 class="s-h2">{{ text('about.title') }}</h2></div>
          <RouterLink :to="route('profil')" class="s-more">{{ text('about.more') }} <ArrowRight :size="16" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        </div>
        <div class="yh-bento">
          <RouterLink :to="route('fasilitas')" class="s-tile yh-big-tile" :class="facilities.page.value?.items[0]?.image ? 's-tile--photo' : 's-tile--plum'">
            <div v-if="facilities.page.value?.items[0]?.image" class="s-tile-bg"><SitePhoto :image="facilities.page.value.items[0].image" :title="text('about.fasilitasTitle')" sizes="(max-width: 640px) 100vw, 40vw" /></div>
            <span class="s-tile-arrow" aria-hidden="true"><ArrowUpRight :size="20" /></span>
            <div><h3>{{ text('about.fasilitasTitle') }}</h3><p>{{ text('about.fasilitasText') }}</p></div>
          </RouterLink>
          <RouterLink :to="route('agenda')" class="s-tile s-tile--acc">
            <span class="s-tile-icon" aria-hidden="true"><CalendarDays :size="24" /></span>
            <div><h3>{{ text('about.agendaTitle') }}</h3><p>{{ text('about.agendaText') }}</p></div>
          </RouterLink>
          <RouterLink :to="route('guru')" class="s-tile s-tile--sun">
            <span class="s-tile-icon" aria-hidden="true"><UsersRound :size="24" /></span>
            <div><h3>{{ text('about.guruTitle') }}</h3><p>{{ text('about.guruText') }}</p></div>
          </RouterLink>
          <RouterLink :to="route('prestasi')" class="s-tile s-tile--ink">
            <span class="s-tile-icon" aria-hidden="true"><Trophy :size="24" /></span>
            <div><h3>{{ text('about.prestasiTitle') }}</h3><p>{{ text('about.prestasiText') }}</p></div>
          </RouterLink>
          <RouterLink :to="route('dokumen')" class="s-tile s-tile--white">
            <span class="s-tile-icon" aria-hidden="true"><FileDown :size="24" /></span>
            <div><h3>{{ text('about.dokumenTitle') }}</h3><p>{{ text('about.dokumenText') }}</p></div>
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
        <div class="yh-news" :style="{ '--news': news.page.value?.items.length || 3 }">
          <template v-if="news.page.value">
            <NewsCard v-for="entry in news.page.value.items" :key="entry.id" :entry="entry" show-level />
            <div v-if="news.page.value.items.length === 0" class="s-empty yh-news-empty"><b>Belum ada berita.</b><span>Kabar kegiatan siswa akan tampil di sini.</span></div>
          </template>
          <template v-else><div v-for="index in 3" :key="index" class="s-skeleton yh-news-skeleton" /></template>
          <AgendaPanel :items="agenda.page.value?.items ?? []" />
        </div>
      </div>
    </section>

    <section v-if="shown('gallery') && gallery.page.value?.items.length" class="s-sec">
      <div class="s-wrap">
        <div class="s-head">
          <div><div class="s-kick">{{ text('gallery.kick') }}</div><h2 class="s-h2">{{ text('gallery.title') }}</h2></div>
          <RouterLink :to="route('galeri')" class="s-more">Buka galeri <ArrowRight :size="16" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
        </div>
        <div class="yh-gal">
          <RouterLink v-for="(item, index) in gallery.page.value.items" :key="item.id" :to="route('galeri')" class="yh-gal-item" :aria-label="item.title">
            <img v-if="videoThumb(item)" :src="videoThumb(item)!" :alt="item.title" loading="lazy" />
            <SitePhoto v-else :image="item.image" :title="item.title" :tone="index % 2 ? 'sun' : 'plum'" scale="s" :sizes="index === 0 ? '(max-width: 640px) 100vw, 40vw' : '(max-width: 640px) 50vw, 20vw'" />
            <span v-if="item.fields.video" class="s-play" aria-hidden="true"><Play :size="22" fill="currentColor" /></span>
          </RouterLink>
        </div>
      </div>
    </section>

    <PpdbBlock v-if="shown('ppdb')" portal="yayasan" :kick="text('ppdb.kick')" :title="text('ppdb.title')" :text="text('ppdb.text')" :whatsapp="whatsapp" />
  </div>
</template>

<style scoped>
.yh-lead { max-width: 420px; }
.yh-moto { position: absolute; bottom: 44px; left: -58px; display: block; width: 290px; padding: 22px 24px 24px; border-radius: 20px; background: var(--im-sd); color: #fff; }
.yh-moto-win { display: flex; gap: 6px; }
.yh-moto-win i { display: block; width: 16px; height: 21px; border-radius: 4px 4px 3px 3px; }
.yh-moto-win i:nth-child(1) { background: var(--im-sky); }
.yh-moto-win i:nth-child(2) { background: var(--im-lime); }
.yh-moto-win i:nth-child(3) { background: var(--im-sun); }
.yh-moto-k { display: block; margin-top: 16px; font-size: 12px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; opacity: .85; }
.yh-moto-t { display: block; margin-top: 4px; font-family: var(--im-display); font-size: 25px; font-weight: 800; letter-spacing: -.02em; line-height: 1.08; }

.yh-portals { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.yh-portal { display: grid; min-height: 420px; grid-template-columns: 1fr 230px; overflow: hidden; border-radius: 28px; color: #fff; }
.yh-portal--sd { background: var(--im-sd); }
.yh-portal--paud { background: var(--im-paud); }
.yh-portal-in { display: flex; flex-direction: column; padding: 36px 36px 34px; }
.yh-portal-logo { display: block; width: 72px; height: 72px; }
.yh-portal-logo img { width: 100%; height: 100%; object-fit: contain; }
.yh-portal-level { margin: 24px 0 0; font-size: 13px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; opacity: .85; }
.yh-portal h3 { margin: 8px 0 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.025em; line-height: 1; }
.yh-portal-tag { max-width: 340px; margin: 12px 0 0; font-size: 16px; opacity: .9; }
.yh-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 22px 0 28px; padding: 0; list-style: none; }
.yh-chips li { padding: 7px 12px; border: 1.5px solid rgba(255, 255, 255, .45); border-radius: 10px; font-size: 13.5px; font-weight: 700; }
.yh-portal-go { align-self: flex-start; margin-top: auto; }
.yh-portal-pic { padding: 12px 12px 12px 0; }
.yh-portal-pic > div { height: 100%; overflow: hidden; border-radius: 20px; }

.yh-vm { display: grid; grid-template-columns: 1fr 1.15fr; overflow: hidden; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.yh-vm-l { display: flex; flex-direction: column; padding: 48px 44px; background: var(--im-plum); color: #fff; }
.yh-sun { color: var(--im-sun); }
.yh-visi { margin: 18px 0 0; font-family: var(--im-display); font-size: 38px; font-weight: 800; letter-spacing: -.02em; line-height: 1.12; }
.yh-vm-go { margin-top: auto; padding-top: 32px; }
.yh-vm-r { padding: 48px 48px 44px; }
.yh-misi { display: grid; gap: 4px; margin: 14px 0 0; padding: 0; list-style: none; }
.yh-misi li { display: flex; align-items: flex-start; gap: 18px; padding: 18px 0; border-top: 1px solid var(--im-line); font-size: 17.5px; font-weight: 600; line-height: 1.5; }
.yh-misi li:first-child { border-top: 0; }
.yh-misi-n { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border-radius: 11px; font-family: var(--im-display); font-size: 19px; font-weight: 800; }
.yh-misi-n--0 { background: var(--im-sky); color: #fff; }
.yh-misi-n--1 { background: var(--im-lime); color: var(--im-ink); }
.yh-misi-n--2 { background: var(--im-sun); color: var(--im-ink); }
.yh-misi-n--3 { background: var(--im-sd); color: #fff; }

.yh-bento { display: grid; grid-template-columns: 1.25fr 1fr 1fr; grid-template-rows: 280px 280px; gap: 20px; }
.yh-big-tile { grid-row: span 2; }

/* One to three cards share the room left of the agenda, so it keeps its width. */
.yh-news { display: grid; grid-template-columns: repeat(var(--news, 3), minmax(0, 1fr)) 380px; gap: 20px; }
.yh-news-empty { grid-column: span 3; align-content: center; }
.yh-news-skeleton { min-height: 360px; }

.yh-gal { display: grid; height: 300px; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 14px; }
.yh-gal-item { position: relative; overflow: hidden; border-radius: 20px; }
.yh-gal-item img { width: 100%; height: 100%; object-fit: cover; }

@media (max-width: 1100px) {
  .yh-news { grid-template-columns: 1fr 1fr; }
  .yh-news-empty { grid-column: span 2; }
  .yh-news > .s-agenda { grid-column: span 2; }
  .yh-portal { grid-template-columns: 1fr; }
  .yh-portal-pic { display: none; }
}
@media (max-width: 960px) {
  .yh-moto { right: 28px; bottom: 28px; left: 28px; width: auto; }
  .yh-vm { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .yh-moto { right: 22px; bottom: 22px; left: 22px; padding: 16px 18px 18px; border-radius: 16px; }
  .yh-moto-k { margin-top: 12px; }
  .yh-moto-t { font-size: 20px; }
  .yh-portals { grid-template-columns: 1fr; gap: 14px; }
  .yh-portal { min-height: 0; border-radius: 24px; }
  .yh-portal-in { padding: 26px 22px 24px; }
  .yh-portal-logo { width: 60px; height: 60px; }
  .yh-portal-level { margin-top: 18px; }
  .yh-portal h3 { font-size: 32px; }
  .yh-portal-tag { font-size: 15px; }
  .yh-chips li { font-size: 12.5px; }
  .yh-vm { border-radius: 24px; }
  .yh-vm-l { padding: 30px 22px; }
  .yh-visi { font-size: 27px; }
  .yh-vm-r { padding: 26px 22px 18px; }
  .yh-misi li { gap: 14px; padding: 14px 0; font-size: 15.5px; }
  .yh-misi-n { width: 32px; height: 32px; font-size: 16px; }
  .yh-bento { grid-template-columns: 1fr 1fr; grid-template-rows: 260px 170px 170px; gap: 12px; }
  .yh-big-tile { grid-row: auto; grid-column: span 2; }
  .yh-bento .s-tile:not(.yh-big-tile) p { display: none; }
  .yh-news { grid-template-columns: 1fr; gap: 14px; }
  .yh-news-empty, .yh-news > .s-agenda { grid-column: auto; }
  .yh-news-skeleton { min-height: 118px; }
  .yh-gal { height: auto; grid-template-columns: 1fr 1fr; grid-template-rows: 200px 120px; gap: 10px; }
  .yh-gal-item:first-child { grid-column: span 2; }
  .yh-gal-item:nth-child(4) { display: none; }
}
</style>
