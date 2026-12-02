<script setup lang="ts">
import { ArrowRight, Check, Copy, Download, FileText, MessageCircle, Share2 } from '@lucide/vue';
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { createPpdbFormClient, currentWave, dateLong, phoneDisplay, rupiah, schoolToday, type Level, type PpdbForm, type Wave } from '../../../features/ppdb/web';
import FaqList from '../../site/components/FaqList.vue';
import PageHead from '../../site/components/PageHead.vue';
import { LOGO, pageTitle, useEntries, usePageText, usePortal, useTitle, whatsappLink } from '../../site/site';
import { sitePath, siteRouteName, SITE_PORTAL_NAMES } from '../../site-map';

/**
 * The PPDB announcement, one per school at its own address (/ppdb/paud,
 * /ppdb/sd: the links the committee sends on WhatsApp): the waves and what
 * each costs, how to register online or in person, what to bring, who to
 * ask, and the school itself (vision, motto, programmes, facilities,
 * self-development) from its portal. /ppdb without a school shows the first
 * one taking registrations. The form is its own page, /ppdb/<school>/daftar.
 */
const props = defineProps<{ level?: Level }>();

const client = createPpdbFormClient();
// undefined while loading, null when it could not be reached.
const form = ref<PpdbForm | null | undefined>(undefined);
onMounted(async () => {
  const result = await client.open();
  form.value = result.ok ? result.form : null;
});

// Without a school in the address, the first one taking registrations, else PAUD.
const level = computed<Level>(() => props.level ?? (form.value && !form.value.levels.paud.open && form.value.levels.sd.open ? 'sd' : 'paud'));
const levelRoute = (option: Level) => ({ name: siteRouteName('yayasan', `ppdb-${option}`) });

const names = computed(() => SITE_PORTAL_NAMES[level.value]);
useTitle(() => pageTitle('yayasan', props.level ? `PPDB ${names.value.short}` : 'PPDB'));
const settings = computed(() => form.value?.levels[level.value] ?? null);
const school = usePortal(() => level.value);
// The page's headings are the school's own words, written in its portal settings.
const text = usePageText(() => level.value, school);
const yayasan = usePortal(() => 'yayasan');
const programs = useEntries(() => ({ portal: level.value, type: 'program', query: { limit: 8 } }));
const facilities = useEntries(() => ({ portal: level.value, type: 'fasilitas', query: { limit: 8 } }));
const activities = useEntries(() => ({ portal: level.value, type: 'pengembangan', query: { limit: 8 } }));
const faq = useEntries(() => ({ portal: 'yayasan', type: 'faq', query: { limit: 8 } }));

const today = schoolToday();
const wave = computed(() => (settings.value ? currentWave(settings.value.waves, today) : null));
const nextWave = computed(() => settings.value?.waves.find((item) => item.start && item.start > today) ?? null);
const isNow = (item: Wave) => wave.value === item;
const isOver = (item: Wave) => Boolean(item.end && item.end < today);

function period(item: Wave): string {
  if (item.start && item.end) {
    const [from, to] = [dateLong(item.start), dateLong(item.end)];
    // "20 Januari – 20 Februari 2027" when both fall in one year.
    return item.start.slice(0, 4) === item.end.slice(0, 4) ? `${from.replace(/ \d{4}$/, '')} – ${to}` : `${from} – ${to}`;
  }
  if (item.start) return `Mulai ${dateLong(item.start)}`;
  if (item.end) return `Sampai ${dateLong(item.end)}`;
  return 'Tanggal menyusul';
}
const total = (item: Wave) => item.fees.reduce((sum, fee) => sum + fee.amount, 0);

const status = computed(() => {
  const own = settings.value;
  if (!own) return null;
  if (!own.open) return { live: false, text: 'Pendaftaran online belum dibuka. Hubungi panitia untuk informasi jadwal.' };
  if (wave.value) return { live: true, text: `${wave.value.name} dibuka · ${period(wave.value)}` };
  if (nextWave.value) return { live: true, text: `Formulir sudah bisa diisi · ${nextWave.value.name} mulai ${dateLong(nextWave.value.start)}` };
  return { live: true, text: 'Pendaftaran dibuka.' };
});

const intro = computed(
  () =>
    settings.value?.intro ||
    (level.value === 'paud'
      ? 'Bagi ayah bunda yang mencari sekolah dengan dasar islami untuk si buah hati: pendaftaran KB, TK A, dan TK B dibuka.'
      : 'Pendaftaran siswa baru kelas 1 dan pindahan SDIT Insan Mulia Bululawang dibuka.'),
);

const contacts = computed(() =>
  (settings.value?.contacts ?? []).map((contact) => ({
    ...contact,
    display: phoneDisplay(contact.phone),
    link: whatsappLink(contact.phone, `Assalamualaikum, saya ingin bertanya tentang PPDB ${names.value.name}.`),
  })),
);
const firstContact = computed(() => contacts.value[0]?.link ?? null);
const payment = computed(() => (settings.value?.payment.number ? settings.value.payment : null));
const brochure = computed(() => {
  const id = school.value?.settings.ppdb.brochureFileId;
  return id ? (school.value?.files[id] ?? null) : null;
});
const socials = computed(() => {
  const own = school.value?.settings.contact;
  const base = yayasan.value?.settings.contact;
  return (
    [
      ['Instagram', own?.instagram || base?.instagram || ''],
      ['YouTube', own?.youtube || base?.youtube || ''],
      ['Facebook', own?.facebook || base?.facebook || ''],
      ['TikTok', own?.tiktok || base?.tiktok || ''],
    ] as const
  ).filter(([, href]) => /^https?:\/\//i.test(href));
});

const about = computed(() => {
  const own = school.value?.settings;
  return own ? { visi: own.visi, moto: own.moto, misi: own.misi } : null;
});
const lists = computed(() =>
  [
    { title: text('ppdb.programTitle'), key: 'program', items: programs.page.value?.items ?? [] },
    { title: text('ppdb.fasilitasTitle'), key: 'fasilitas', items: facilities.page.value?.items ?? [] },
    { title: text('ppdb.pengembanganTitle'), key: 'pengembangan', items: activities.page.value?.items ?? [] },
  ].filter((list) => list.items.length),
);

const copied = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;
async function copyNumber(): Promise<void> {
  if (!payment.value) return;
  try {
    await navigator.clipboard.writeText(payment.value.number.replace(/\s/g, ''));
    copied.value = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied.value = false), 2000);
  } catch {
    // Without clipboard access the number stays on screen to copy by hand.
  }
}
watch(level, () => (copied.value = false));

const formRoute = computed(() => ({ name: siteRouteName('yayasan', `daftar-${level.value}`) }));

/** Passes this school's announcement on: the phone's share sheet, else WhatsApp. */
async function share(): Promise<void> {
  const url = `${window.location.origin}${sitePath('yayasan', `ppdb/${level.value}`)}`;
  const message = `Pendaftaran ${names.value.name}${form.value?.academicYear ? ` tahun ajaran ${form.value.academicYear}` : ''} sudah dibuka. Info biaya dan formulir online:`;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: `PPDB ${names.value.short}`, text: message, url });
      return;
    } catch (error) {
      // Closing the share sheet is a choice, not a reason to open WhatsApp instead.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`, '_blank', 'noopener');
}
</script>

<template>
  <div class="pd" :class="`site--${level}`">
    <PageHead
      :kicker="form?.academicYear ? `PPDB tahun ajaran ${form.academicYear}` : 'PPDB Insan Mulia'"
      :title="text('ppdb.title')"
      :intro="intro"
      :crumbs="[{ label: 'Beranda', to: { name: 'home' } }]"
    >
      <nav class="pd-levels" aria-label="Pilih jenjang">
        <RouterLink
          v-for="option in (['paud', 'sd'] as const)"
          :key="option"
          :to="levelRoute(option)"
          replace
          class="pd-level"
          :class="{ 'pd-level--on': level === option }"
          :aria-current="level === option ? 'page' : undefined"
        >
          <img :src="LOGO[option]" alt="" width="44" height="44" />
          <span><b>{{ SITE_PORTAL_NAMES[option].short }}</b><small>{{ option === 'paud' ? 'KB, TK A, TK B' : 'Kelas 1 sampai 6' }}</small></span>
        </RouterLink>
      </nav>
      <div v-if="status" class="pd-status">
        <p><span class="pd-dot" :class="{ 'pd-dot--live': status.live }" aria-hidden="true" />{{ status.text }}</p>
        <div class="pd-status-actions">
          <RouterLink v-if="settings?.open" :to="formRoute" class="s-btn s-btn--sun">Isi formulir online <ArrowRight :size="18" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
          <a v-if="firstContact" :href="firstContact" target="_blank" rel="noopener noreferrer" class="s-btn s-btn--ghost"><MessageCircle :size="18" aria-hidden="true" /> Tanya panitia</a>
          <button type="button" class="s-btn s-btn--ghost" @click="share"><Share2 :size="18" aria-hidden="true" /> Bagikan</button>
        </div>
      </div>
    </PageHead>

    <div>
      <section class="s-body">
        <div class="s-wrap">
          <div v-if="form === undefined" class="s-skeleton pd-skeleton" />
          <div v-else-if="form === null" class="s-empty">
            <b>Pengumuman belum bisa dimuat.</b>
            <span>Periksa sambungan internet, lalu muat ulang halaman ini.</span>
          </div>
          <template v-else-if="settings">
            <div v-if="settings.waves.length">
              <div class="s-head"><div><div class="s-kick">{{ text('ppdb.feesKick') }}</div><h2 class="s-h2">{{ text('ppdb.feesTitle') }}</h2></div></div>
              <div class="pd-waves" :class="`pd-waves--${Math.min(settings.waves.length, 3)}`">
                <article v-for="item in settings.waves" :key="item.name" class="pd-wave" :class="{ 'pd-wave--now': isNow(item), 'pd-wave--over': isOver(item) }">
                  <header>
                    <div class="pd-wave-top">
                      <h3>{{ item.name }}</h3>
                      <span v-if="isNow(item)" class="pd-tag">Sedang dibuka</span>
                      <span v-else-if="isOver(item)" class="pd-tag pd-tag--over">Sudah ditutup</span>
                    </div>
                    <p>{{ period(item) }}</p>
                  </header>
                  <dl v-if="item.fees.length">
                    <div v-for="fee in item.fees" :key="fee.label">
                      <dt>{{ fee.label }}</dt>
                      <dd :class="{ 'pd-free': fee.amount === 0 }">{{ fee.amount === 0 ? 'Gratis' : rupiah(fee.amount) }}</dd>
                    </div>
                  </dl>
                  <footer v-if="item.fees.length">
                    <span>Total</span>
                    <b class="num">{{ rupiah(total(item)) }}</b>
                  </footer>
                </article>
              </div>
            </div>

            <div class="pd-ways" :class="{ 'pd-ways--top': settings.waves.length }">
              <article v-if="settings.online.length" class="pd-way">
                <div class="s-kick">{{ text('ppdb.waysKick') }}</div>
                <h3>{{ text('ppdb.onlineTitle') }}</h3>
                <ol class="pd-steps">
                  <li v-for="(line, index) in settings.online" :key="index"><span class="pd-n">{{ index + 1 }}</span><span>{{ line }}</span></li>
                </ol>
                <div v-if="payment" class="pd-pay">
                  <span class="pd-pay-bank">Transfer ke {{ payment.bank }}</span>
                  <span class="pd-pay-number num">{{ payment.number }}</span>
                  <span class="pd-pay-holder">a.n. {{ payment.holder }}</span>
                  <button type="button" class="pd-copy" @click="copyNumber">
                    <component :is="copied ? Check : Copy" :size="16" aria-hidden="true" />{{ copied ? 'Nomor tersalin' : 'Salin nomor rekening' }}
                  </button>
                </div>
                <RouterLink v-if="settings.open" :to="formRoute" class="s-btn s-btn--acc pd-way-cta">Isi formulir online <ArrowRight :size="18" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
              </article>
              <article v-if="settings.offline.length || settings.requirements.length" class="pd-way">
                <div class="s-kick">{{ text('ppdb.waysKick') }}</div>
                <h3>{{ text('ppdb.offlineTitle') }}</h3>
                <ol v-if="settings.offline.length" class="pd-steps">
                  <li v-for="(line, index) in settings.offline" :key="index"><span class="pd-n">{{ index + 1 }}</span><span>{{ line }}</span></li>
                </ol>
                <div v-if="settings.requirements.length" class="pd-bring">
                  <b>{{ text('ppdb.bringTitle') }}</b>
                  <ul>
                    <li v-for="(line, index) in settings.requirements" :key="index"><Check :size="17" :stroke-width="2.6" aria-hidden="true" /><span>{{ line }}</span></li>
                  </ul>
                </div>
                <p v-if="settings.hours" class="pd-hours"><b>{{ text('ppdb.hoursTitle') }}</b>{{ settings.hours }}</p>
              </article>
            </div>

            <div v-if="!settings.waves.length && !settings.online.length && !settings.offline.length" class="s-empty">
              <b>Pengumuman PPDB {{ names.short }} segera terbit.</b>
              <span>Biaya, jadwal, dan cara mendaftar akan tampil di sini. Untuk pertanyaan, hubungi panitia.</span>
            </div>
          </template>
        </div>
      </section>

      <section v-if="about && (about.visi || lists.length)" class="s-sec">
        <div class="s-wrap">
          <div class="s-head">
            <div><div class="s-kick">{{ text('ppdb.aboutKick') }}</div><h2 class="s-h2">{{ text('ppdb.aboutTitle') }}</h2></div>
            <RouterLink :to="{ name: siteRouteName(level, 'home') }" class="s-more">Kunjungi portal {{ level === 'paud' ? 'PAUD' : 'SDIT' }} <ArrowRight :size="16" :stroke-width="2.3" aria-hidden="true" /></RouterLink>
          </div>
          <div class="pd-about">
            <div v-if="about.visi" class="pd-visi">
              <span class="pd-win" aria-hidden="true"><i /><i /><i /></span>
              <div class="s-kick">Visi</div>
              <p>{{ about.visi }}</p>
              <template v-if="about.moto">
                <div class="s-kick pd-moto-k">Moto</div>
                <p class="pd-moto">{{ about.moto }}</p>
              </template>
            </div>
            <div class="pd-lists">
              <div v-for="list in lists" :key="list.key" class="pd-list">
                <h3>{{ list.title }}</h3>
                <ul>
                  <li v-for="item in list.items" :key="item.id">{{ item.title }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section v-if="settings && (contacts.length || socials.length || brochure)" class="s-sec">
        <div class="s-wrap">
          <div class="pd-ask">
            <div class="pd-ask-text">
              <div class="s-kick">{{ text('ppdb.askKick') }}</div>
              <h2>{{ text('ppdb.askTitle') }}</h2>
              <p v-if="text('ppdb.askText')">{{ text('ppdb.askText') }}</p>
              <div v-if="socials.length" class="pd-social">
                <span>Ikuti kegiatan kami</span>
                <a v-for="[label, href] in socials" :key="label" :href="href" target="_blank" rel="noopener noreferrer">{{ label }}</a>
              </div>
            </div>
            <div class="pd-ask-list">
              <a v-for="contact in contacts" :key="contact.phone" :href="contact.link ?? undefined" target="_blank" rel="noopener noreferrer" class="pd-contact">
                <span class="pd-contact-icon" aria-hidden="true"><MessageCircle :size="22" /></span>
                <span><b>{{ contact.name }}</b><small class="num">{{ contact.display }}</small></span>
                <ArrowRight :size="18" aria-hidden="true" class="pd-go" />
              </a>
              <a v-if="brochure" :href="brochure.url" :download="brochure.name" class="pd-contact">
                <span class="pd-contact-icon" aria-hidden="true"><FileText :size="22" /></span>
                <span><b>Brosur PPDB</b><small>{{ brochure.name }}</small></span>
                <Download :size="18" aria-hidden="true" class="pd-go" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section v-if="faq.page.value?.items.length" class="s-sec">
        <div class="s-wrap">
          <div class="pd-faq">
            <div><div class="s-kick">{{ text('ppdb.faqKick') }}</div><h2 class="s-h2">{{ text('ppdb.faqTitle') }}</h2></div>
            <FaqList :items="faq.page.value.items" />
          </div>
        </div>
      </section>

      <section v-if="settings?.open" class="s-sec">
        <div class="s-wrap">
          <div class="s-ppdb">
            <div>
              <div class="s-kick">{{ text('ppdb.ctaKick') }}</div>
              <h2>{{ text('ppdb.ctaTitle') }}</h2>
              <p v-if="text('ppdb.ctaText')">{{ text('ppdb.ctaText') }}</p>
            </div>
            <div class="s-choice">
              <RouterLink :to="formRoute" class="s-ch">
                <span class="s-ch-logo"><img :src="LOGO[level]" alt="" width="56" height="56" loading="lazy" /></span>
                <span><b>Formulir {{ names.short }}</b><small>Sekitar 15 menit</small></span>
                <span class="s-ch-go" aria-hidden="true"><ArrowRight :size="20" /></span>
              </RouterLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.pd-levels { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }
.pd-level { display: flex; min-width: 240px; align-items: center; gap: 14px; padding: 12px 20px 12px 12px; border: 2px solid rgba(255, 255, 255, .28); border-radius: 18px; color: #fff; text-align: left; transition: border-color .15s, background-color .15s; }
.pd-level:hover { border-color: rgba(255, 255, 255, .7); }
.pd-level--on { border-color: #fff; background: #fff; color: var(--im-ink); }
.pd-level img { width: 44px; height: 44px; flex: none; }
.pd-level b { display: block; font-family: var(--im-display); font-size: 20px; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.pd-level small { font-size: 13px; font-weight: 600; opacity: .75; }
.pd-status { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 18px; margin-top: 30px; padding-top: 26px; border-top: 1px solid rgba(255, 255, 255, .2); }
.pd-status p { display: flex; align-items: center; gap: 12px; margin: 0; color: #fff; font-size: 17px; font-weight: 700; }
.pd-dot { width: 12px; height: 12px; flex: none; border-radius: 50%; background: rgba(255, 255, 255, .5); }
.pd-dot--live { background: var(--im-lime); box-shadow: 0 0 0 4px rgba(163, 198, 34, .3); }
.pd-status-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.pd-skeleton { height: 480px; }

.pd-waves { display: grid; gap: 20px; }
.pd-waves--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pd-waves--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.pd-wave { display: flex; flex-direction: column; padding: 30px; border: 1px solid var(--im-line); border-radius: 26px; background: #fff; }
.pd-wave--now { border-color: var(--acc); box-shadow: inset 0 0 0 2px var(--acc); }
.pd-wave--over { background: var(--im-paper-2); }
.pd-wave--over h3, .pd-wave--over dd, .pd-wave--over footer b { color: var(--im-mute); }
.pd-wave-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.pd-wave h3 { margin: 0; font-family: var(--im-display); font-size: 28px; font-weight: 800; letter-spacing: -.02em; line-height: 1.05; }
.pd-wave header p { margin: 6px 0 0; color: var(--im-ink-2); font-size: 15px; font-weight: 600; }
.pd-tag { flex: none; padding: 5px 10px; border-radius: 8px; background: var(--acc); color: #fff; font-size: 12px; font-weight: 800; }
.pd-tag--over { background: var(--im-line-strong); color: var(--im-ink-2); }
.pd-wave dl { display: grid; margin: 22px 0 0; }
.pd-wave dl div { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding: 13px 0; border-top: 1px solid var(--im-line); }
.pd-wave dt { color: var(--im-ink-2); font-size: 15px; line-height: 1.4; }
.pd-wave dd { flex: none; margin: 0; font-size: 15.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
.pd-free { color: var(--im-green, #5E7F0E); }
.pd-wave footer { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-top: auto; padding-top: 16px; border-top: 2px solid var(--im-ink); }
.pd-wave footer span { font-size: 14px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
.pd-wave footer b { font-family: var(--im-display); font-size: 28px; font-weight: 800; letter-spacing: -.02em; }
.pd-wave--now footer b { color: var(--acc-deep); }

.pd-ways { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 20px; }
.pd-ways--top { margin-top: 72px; }
.pd-way { display: flex; flex-direction: column; padding: 40px; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.pd-way h3 { margin: 10px 0 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.03em; line-height: 1; }
.pd-steps { display: grid; gap: 14px; margin: 24px 0 0; padding: 0; list-style: none; }
.pd-steps li { display: flex; align-items: flex-start; gap: 14px; font-size: 16px; line-height: 1.5; }
.pd-n { display: grid; width: 30px; height: 30px; flex: none; place-items: center; border-radius: 9px; background: var(--acc); color: #fff; font-family: var(--im-display); font-size: 16px; font-weight: 800; }
.pd-pay { display: grid; gap: 2px; margin-top: 26px; padding: 22px 24px; border-radius: 20px; background: var(--im-plum); color: #fff; }
.pd-pay-bank { color: var(--im-sun); font-size: 13px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
.pd-pay-number { margin-top: 6px; font-family: var(--im-display); font-size: 30px; font-weight: 800; letter-spacing: .02em; overflow-wrap: anywhere; }
.pd-pay-holder { color: rgba(255, 255, 255, .78); font-size: 15px; font-weight: 600; }
.pd-copy { display: inline-flex; width: fit-content; align-items: center; gap: 8px; margin-top: 14px; padding: 9px 14px; border-radius: 11px; background: #fff; color: var(--im-ink); font-size: 14px; font-weight: 700; }
.pd-copy:hover { background: var(--im-paper); }
.pd-way-cta { width: fit-content; margin-top: 26px; }
.pd-bring { margin-top: 26px; padding: 22px 24px; border-radius: 20px; background: var(--im-paper); }
.pd-bring b { font-size: 15px; font-weight: 800; }
.pd-bring ul { display: grid; gap: 10px; margin: 12px 0 0; padding: 0; list-style: none; }
.pd-bring li { display: flex; align-items: flex-start; gap: 10px; font-size: 15.5px; line-height: 1.45; }
.pd-bring svg { flex: none; margin-top: 2px; color: var(--acc); }
.pd-hours { margin: 22px 0 0; color: var(--im-ink-2); font-size: 15.5px; }
.pd-hours b { display: block; color: var(--im-ink); font-size: 15px; font-weight: 800; }

.pd-about { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.6fr); gap: 20px; }
.pd-visi { padding: 40px; border-radius: 28px; background: var(--im-plum); color: #fff; }
.pd-visi .s-kick { margin-top: 28px; color: var(--im-sun); }
.pd-visi p { margin: 10px 0 0; font-family: var(--im-display); font-size: 26px; font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
.pd-visi .pd-moto-k { margin-top: 30px; padding-top: 24px; border-top: 1px solid rgba(255, 255, 255, .18); }
.pd-visi .pd-moto { font-size: 22px; }
.pd-win { display: flex; gap: 6px; }
.pd-win i { display: block; width: 18px; height: 24px; border-radius: 5px 5px 3px 3px; }
.pd-win i:nth-child(1) { background: var(--im-sky); }
.pd-win i:nth-child(2) { background: var(--im-lime); }
.pd-win i:nth-child(3) { background: var(--im-sun); }
.pd-lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 20px; }
.pd-list { padding: 32px; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.pd-list h3 { margin: 0; font-family: var(--im-display); font-size: 22px; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.pd-list ul { display: grid; gap: 10px; margin: 18px 0 0; padding: 0; list-style: none; }
.pd-list li { position: relative; padding-left: 22px; font-size: 15.5px; font-weight: 600; line-height: 1.45; }
.pd-list li::before { content: ''; position: absolute; top: 7px; left: 0; width: 10px; height: 10px; border-radius: 3px; background: var(--acc); }
.pd-list:nth-child(2) li::before { background: var(--im-sky); }
.pd-list:nth-child(3) li::before { background: var(--im-lime); }

.pd-ask { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 48px; padding: 56px; border-radius: 32px; background: var(--im-ink); color: #fff; }
.pd-ask .s-kick { color: var(--im-sun); }
.pd-ask h2 { margin: 14px 0 0; font-family: var(--im-display); font-size: 48px; font-weight: 800; letter-spacing: -.03em; line-height: 1; }
.pd-ask p { margin: 16px 0 0; color: rgba(255, 255, 255, .75); font-size: 17px; }
.pd-social { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; margin-top: 28px; font-size: 15px; font-weight: 700; }
.pd-social span { color: rgba(255, 255, 255, .6); font-weight: 600; }
.pd-social a { border-bottom: 2px solid var(--im-sun); }
.pd-ask-list { display: grid; gap: 12px; }
.pd-contact { display: flex; align-items: center; gap: 16px; padding: 18px 20px; border-radius: 20px; background: #fff; color: var(--im-ink); }
.pd-contact:hover { background: var(--im-paper); }
.pd-contact-icon { display: grid; width: 46px; height: 46px; flex: none; place-items: center; border-radius: 14px; background: var(--acc); color: #fff; }
.pd-contact b { display: block; font-size: 16.5px; font-weight: 800; }
.pd-contact small { display: block; color: var(--im-mute); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.pd-go { flex: none; margin-left: auto; }
.pd-faq { display: grid; grid-template-columns: 1fr 1.5fr; gap: 48px; }

@media (max-width: 960px) {
  .pd-waves--3 { grid-template-columns: minmax(0, 1fr); }
  .pd-about, .pd-ask, .pd-faq { grid-template-columns: minmax(0, 1fr); }
  .pd-ask { gap: 28px; padding: 44px 36px; }
  .pd-faq { gap: 24px; }
}
@media (max-width: 720px) {
  .pd-waves--2 { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .pd-levels { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 24px; }
  .pd-level { min-width: 0; gap: 10px; padding: 10px; border-radius: 15px; }
  .pd-level img { width: 36px; height: 36px; }
  .pd-level b { font-size: 15px; }
  .pd-level small { display: none; }
  .pd-status { margin-top: 24px; padding-top: 20px; }
  .pd-status p { align-items: flex-start; font-size: 15.5px; }
  .pd-dot { margin-top: 5px; }
  .pd-status-actions, .pd-status-actions .s-btn { width: 100%; }
  .pd-wave { padding: 24px 22px; border-radius: 22px; }
  .pd-wave h3 { font-size: 24px; }
  .pd-ways--top { margin-top: 48px; }
  .pd-way { padding: 28px 22px; border-radius: 24px; }
  .pd-way h3 { font-size: 32px; }
  .pd-steps li { font-size: 15.5px; }
  .pd-pay { padding: 20px; }
  .pd-pay-number { font-size: 24px; }
  .pd-way-cta { width: 100%; }
  .pd-visi { padding: 28px 22px; border-radius: 24px; }
  .pd-visi p { font-size: 22px; }
  .pd-list { padding: 24px 22px; border-radius: 24px; }
  .pd-ask { padding: 32px 20px 20px; border-radius: 26px; }
  .pd-ask h2 { font-size: 34px; }
  .pd-contact { padding: 14px 16px; border-radius: 17px; }
}
</style>
