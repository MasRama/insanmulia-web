<script setup lang="ts">
import { ArrowLeft, MessageCircle } from '@lucide/vue';
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { createPpdbFormClient, documentRequirements, phoneDisplay, schoolToday, type Level, type PpdbForm as PpdbFormState } from '../../../features/ppdb/web';
import PageHead from '../../site/components/PageHead.vue';
import PpdbForm from '../../site/components/PpdbForm.vue';
import { pageTitle, usePageText, usePortal, useTitle, whatsappLink } from '../../site/site';
import { siteRouteName, SITE_PORTAL_NAMES } from '../../site-map';

/**
 * One school's online registration form, at its own address
 * (/ppdb/paud/daftar, /ppdb/sd/daftar) so a link opens straight onto it.
 * Beside it, what to have at hand; when the school is not taking
 * registrations, who to ask.
 */
const props = defineProps<{ level: Level }>();
const level = computed(() => props.level);

const client = createPpdbFormClient();
// undefined while opening, null when the form could not be reached.
const form = ref<PpdbFormState | null | undefined>(undefined);
async function refresh(): Promise<PpdbFormState | null> {
  const result = await client.open();
  form.value = result.ok ? result.form : null;
  return form.value;
}
onMounted(() => void refresh());

const names = computed(() => SITE_PORTAL_NAMES[level.value]);
// The page's headings are the school's own words, written in its portal settings.
const text = usePageText(() => level.value, usePortal(() => level.value));
useTitle(() => pageTitle('yayasan', `Formulir PPDB ${names.value.short}`));
const other = computed<Level>(() => (level.value === 'paud' ? 'sd' : 'paud'));
const settings = computed(() => form.value?.levels[level.value] ?? null);
// What the form asks for today, as the committee set it; nothing to list until the settings arrive.
const documents = computed(() => (settings.value ? documentRequirements(level.value, settings.value, schoolToday()) : []));
const asksTransfer = computed(() => documents.value.some((item) => item.kind === 'transfer'));
const open = computed(() => Boolean(form.value?.token && settings.value?.open));
const anyOpen = computed(() => Boolean(form.value?.token));
const contact = computed(() => {
  const first = settings.value?.contacts[0];
  return first ? { ...first, display: phoneDisplay(first.phone), link: whatsappLink(first.phone, `Assalamualaikum, saya ingin bertanya tentang PPDB ${names.value.name}.`) } : null;
});
const announcement = computed(() => ({ name: siteRouteName('yayasan', `ppdb-${level.value}`) }));
</script>

<template>
  <div class="dp" :class="`site--${level}`">
    <PageHead
      :kicker="form?.academicYear ? `PPDB tahun ajaran ${form.academicYear}` : 'PPDB Insan Mulia'"
      :title="text('daftar.title')"
      :intro="text('daftar.intro')"
      :crumbs="[{ label: 'Beranda', to: { name: 'home' } }, { label: 'PPDB', to: announcement }]"
    />

    <section class="s-body">
      <div class="s-wrap">
        <div class="dp-grid">
          <aside class="dp-side">
            <div class="dp-card">
              <h2>{{ text('daftar.prepTitle') }}</h2>
              <ul>
                <li>Nomor HP orang tua yang aktif di WhatsApp</li>
                <li v-for="item in documents" :key="item.kind">{{ item.label }}<em v-if="!item.required"> (boleh menyusul)</em></li>
              </ul>
              <p v-if="text('daftar.prepNote')" class="dp-note">{{ text('daftar.prepNote') }}</p>
            </div>
            <div v-if="asksTransfer && settings?.payment.number" class="dp-card dp-pay">
              <h2>{{ text('daftar.payTitle') }}</h2>
              <p>Transfer ke {{ settings.payment.bank }} <b class="num">{{ settings.payment.number }}</b> a.n. {{ settings.payment.holder }} sebelum mengisi, lalu unggah bukti transfernya di formulir. Rincian biaya ada di <RouterLink :to="announcement">pengumuman PPDB</RouterLink>.</p>
            </div>
            <a v-if="contact?.link" :href="contact.link" target="_blank" rel="noopener noreferrer" class="dp-ask">
              <MessageCircle :size="20" aria-hidden="true" />
              <span><b>{{ text('daftar.helpTitle') }}</b><small>{{ contact.name }} · <span class="num">{{ contact.display }}</span></small></span>
            </a>
          </aside>

          <div class="dp-main">
            <div v-if="form === undefined" class="s-skeleton dp-skeleton" />
            <div v-else-if="form === null" class="s-empty">
              <b>Formulir belum bisa dibuka.</b>
              <span>Periksa sambungan internet, lalu muat ulang halaman ini.</span>
            </div>
            <PpdbForm v-else-if="open" :level="level" :form="form" :client="client" :refresh="refresh" />
            <div v-else class="s-empty dp-closed">
              <b>Pendaftaran online {{ names.short }} sedang ditutup.</b>
              <span>{{ anyOpen ? 'Jenjang lain masih menerima pendaftaran.' : 'Jadwal pendaftaran diumumkan di halaman PPDB.' }} Untuk pertanyaan, hubungi panitia.</span>
              <div class="dp-closed-actions">
                <RouterLink v-if="anyOpen" :to="{ name: siteRouteName('yayasan', `daftar-${other}`) }" class="s-btn s-btn--acc s-btn--sm">Daftar ke {{ SITE_PORTAL_NAMES[other].short }}</RouterLink>
                <RouterLink :to="announcement" class="s-btn s-btn--line s-btn--sm"><ArrowLeft :size="16" aria-hidden="true" /> Pengumuman PPDB</RouterLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dp-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2.4fr); align-items: start; gap: 28px; }
.dp-side { position: sticky; top: 100px; display: grid; gap: 14px; }
.dp-card { padding: 26px; border: 1px solid var(--im-line); border-radius: 22px; background: #fff; }
.dp-card h2 { margin: 0; font-family: var(--im-display); font-size: 20px; font-weight: 800; letter-spacing: -.01em; }
.dp-card ul { display: grid; gap: 10px; margin: 14px 0 0; padding: 0; list-style: none; }
.dp-card li { position: relative; padding-left: 22px; font-size: 15px; font-weight: 600; line-height: 1.45; }
.dp-card li::before { content: ''; position: absolute; top: 7px; left: 0; width: 10px; height: 10px; border-radius: 3px; background: var(--acc); }
.dp-card li:nth-child(2)::before { background: var(--im-sky); }
.dp-card li:nth-child(3)::before { background: var(--im-lime); }
.dp-card li:nth-child(4)::before { background: var(--im-sun); }
.dp-card li:nth-child(5)::before { background: var(--im-plum); }
.dp-card em { color: var(--im-mute); font-style: normal; font-weight: 600; }
.dp-note { margin: 14px 0 0; color: var(--im-ink-2); font-size: 14px; line-height: 1.5; }
.dp-pay { border: 0; background: var(--im-plum); color: #fff; }
.dp-pay p { margin: 10px 0 0; color: rgba(255, 255, 255, .82); font-size: 15px; line-height: 1.55; }
.dp-pay b { color: #fff; font-weight: 800; }
.dp-pay a { color: #fff; text-decoration: underline; text-underline-offset: 3px; }
.dp-ask { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 20px; background: var(--acc); color: #fff; }
.dp-ask:hover { background: var(--acc-deep); }
.dp-ask b { display: block; font-size: 15.5px; font-weight: 800; }
.dp-ask small { font-size: 13.5px; opacity: .88; }
.dp-skeleton { height: 640px; border-radius: 24px; }
.dp-closed-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 14px; }
@media (max-width: 960px) {
  .dp-grid { grid-template-columns: minmax(0, 1fr); }
  .dp-side { position: static; }
}
</style>
