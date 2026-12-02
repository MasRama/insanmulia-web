<script setup lang="ts">
import { Plus, X } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, reactive, ref, toRaw, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import {
  contentRefusalText,
  emptySettings,
  fieldError,
  heroFallback,
  homeSections,
  pageSections,
  PORTAL_INFO,
  RichTextEditor,
  type Portal,
  type PortalSettings,
  type PortalSettingsRecord,
} from '../../../features/content/web';
import { MediaFileField, MediaImageField } from '../../../features/media/web';
import { ImButton, ImCard, ImDialog, ImField, ImNotice, ImPage, ImSpinner, dateTimeShort, showToast } from '../../../shared/ui';
import { mergeStale } from '../../account';
import { contentClient } from '../../cms';
import { PORTAL_LABEL, portalRoute } from '../../content-admin';
import ProfileVideoCard from './ProfileVideoCard.vue';
import SectionTextsEditor from './SectionTextsEditor.vue';

/**
 * A portal's own text: the home page hero and numbers, its profile video,
 * the words and visibility of each home page section, vision, mission, aims
 * and motto, profile, the head's welcome, contact details, the headings of
 * the other pages (on a school, also its PPDB announcement and form) and the
 * school's PPDB brochure.
 */
const props = defineProps<{ portal: Portal }>();

const record = ref<PortalSettingsRecord | null>(null);
const draft = reactive<PortalSettings>(emptySettings());
const opened = ref<PortalSettings>(emptySettings());
const loading = ref(true);
const loadError = ref<string | null>(null);
const errors = ref<Record<string, string[]>>();
const saving = ref(false);
const school = computed(() => props.portal !== 'yayasan');
const head = computed(() => (school.value ? 'kepala sekolah' : 'ketua yayasan'));

function fill(settings: PortalSettings): void {
  Object.assign(draft, structuredClone(settings));
  opened.value = structuredClone(settings);
}

async function load(): Promise<void> {
  loading.value = true;
  const result = await contentClient.settings(props.portal);
  loading.value = false;
  if (!result.ok) {
    loadError.value = contentRefusalText(result);
    return;
  }
  loadError.value = null;
  record.value = result.data.record;
  fill(result.data.record.settings);
}
watch(() => props.portal, () => void load(), { immediate: true });

const dirty = computed(() => JSON.stringify(draft) !== JSON.stringify(opened.value));
const error = (key: string) => fieldError(errors.value, `settings.${key}`);

async function save(): Promise<void> {
  if (!record.value) return;
  saving.value = true;
  // The plain values under the form's proxy: the browser cannot clone a reactive object.
  const settings = structuredClone(toRaw(draft)) as PortalSettings;
  settings.misi = settings.misi.map((line) => line.trim()).filter(Boolean);
  settings.tujuan = settings.tujuan.map((line) => line.trim()).filter(Boolean);
  for (const key of SOCIAL) settings.contact[key] = withScheme(settings.contact[key]);
  const result = await contentClient.saveSettings(props.portal, settings, record.value.revision);
  saving.value = false;
  if (result.ok) {
    errors.value = undefined;
    record.value = result.data.record;
    fill(result.data.record.settings);
    showToast('Pengaturan tersimpan dan tampil di situs', 'good');
    return;
  }
  if (result.code === 'VALIDATION_ERROR') {
    errors.value = result.errors;
    showToast(contentRefusalText(result), 'bad');
    return;
  }
  if (result.code === 'STALE_REVISION' && result.current) {
    const current = result.current as PortalSettingsRecord;
    const merged = mergeStale(opened.value, settings, current.settings);
    record.value = current;
    opened.value = structuredClone(current.settings);
    Object.assign(draft, merged);
    showToast('Pengaturan ini baru diubah orang lain. Perubahan Anda dipertahankan; periksa lalu simpan lagi.', 'warn');
    return;
  }
  showToast(contentRefusalText(result), 'bad');
}

// Social links typed as a bare address ("instagram.com/…") get their https://; anything else is left for the server to check.
const SOCIAL = ['instagram', 'facebook', 'youtube', 'tiktok'] as const;
const withScheme = (value: string) => {
  const link = value.trim();
  return link === '' || /^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`;
};

// Lists the school grows and trims.
function addStat(): void {
  if (draft.stats.length < 4) draft.stats.push({ value: '', label: '' });
}
function addMisi(): void {
  if (draft.misi.length < 12) draft.misi.push('');
}
function addTujuan(): void {
  if (draft.tujuan.length < 12) draft.tujuan.push('');
}

const leaving = ref<((leave: boolean) => void) | null>(null);
onBeforeRouteLeave(() => (dirty.value ? new Promise<boolean>((resolve) => (leaving.value = resolve)) : true));
function answerLeave(leave: boolean): void {
  leaving.value?.(leave);
  leaving.value = null;
}
const beforeUnload = (event: BeforeUnloadEvent) => {
  if (dirty.value) event.preventDefault();
};
onMounted(() => window.addEventListener('beforeunload', beforeUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));
</script>

<template>
  <ImPage
    :title="`Pengaturan ${school ? 'portal' : 'situs'}`"
    :description="`Teks dan foto ${PORTAL_INFO[portal].name}. Bagian yang dikosongkan tidak ditampilkan di situs.`"
    :back="{ label: PORTAL_LABEL[portal], to: { name: portalRoute(portal).home } }"
  >
    <ImNotice v-if="loadError" tone="bad">
      {{ loadError }}
      <ImButton variant="outline" size="sm" @click="load">Coba lagi</ImButton>
    </ImNotice>
    <div v-else-if="loading" class="ps-state"><ImSpinner /></div>
    <form v-else class="ps" novalidate @submit.prevent="save">
      <ImCard title="Beranda" description="Bagian paling atas halaman depan.">
        <div class="ps-grid">
          <div class="ps-stack">
            <ImField v-model="draft.heroTitle" label="Judul besar" :placeholder="heroFallback(portal).title" :error="error('heroTitle')" hint="Apit kata dengan bintang, misalnya *bertaqwa*, agar tampil berwarna." :maxlength="140" />
            <ImField v-model="draft.heroIntro" label="Paragraf pembuka" multiline :rows="4" :placeholder="heroFallback(portal).intro" :error="error('heroIntro')" :maxlength="400" />
            <ImField v-model="draft.tagline" label="Slogan singkat" hint="Tampil di kartu jenjang dan kaki halaman." :error="error('tagline')" :maxlength="160" />
            <ImField v-model="draft.accreditation" label="Akreditasi" placeholder="A" :error="error('accreditation')" :maxlength="10" />
          </div>
          <MediaImageField v-model="draft.heroImageId" label="Foto utama" :error="error('heroImageId')" aspect="4 / 3" />
        </div>
        <fieldset class="ps-list">
          <legend>Angka unggulan <span>(paling banyak 4)</span></legend>
          <div v-for="(stat, index) in draft.stats" :key="index" class="ps-row ps-row--stat">
            <ImField v-model="stat.value" :label="`Angka ${index + 1}`" placeholder="Juz 30" :maxlength="16" />
            <ImField v-model="stat.label" label="Keterangan" placeholder="Hafalan juz 30" :maxlength="60" />
            <button type="button" class="ps-remove" :aria-label="`Hapus angka ${index + 1}`" @click="draft.stats.splice(index, 1)"><X :size="18" /></button>
          </div>
          <ImButton v-if="draft.stats.length < 4" variant="outline" size="sm" @click="addStat"><Plus :size="16" />Tambah angka</ImButton>
        </fieldset>
      </ImCard>

      <ProfileVideoCard v-model="draft.video" :errors="errors" />

      <ImCard title="Bagian halaman depan" description="Urut seperti di situs. Buka sebuah bagian untuk mengubah teksnya; teks yang dikosongkan memakai kalimat bawaan yang tertulis di kotaknya.">
        <SectionTextsEditor v-model="draft.home" :sections="homeSections(portal)" path="settings.home.text" :errors="errors" />
      </ImCard>

      <ImCard title="Visi, misi, tujuan, dan moto">
        <div class="ps-stack">
          <ImField v-model="draft.visi" label="Visi" multiline :rows="2" :error="error('visi')" :maxlength="400" />
          <fieldset class="ps-list">
            <legend>Misi</legend>
            <div v-for="(_, index) in draft.misi" :key="index" class="ps-row">
              <ImField v-model="draft.misi[index]" :label="`Misi ${index + 1}`" :maxlength="300" :error="error(`misi.${index}`)" />
              <button type="button" class="ps-remove" :aria-label="`Hapus misi ${index + 1}`" @click="draft.misi.splice(index, 1)"><X :size="18" /></button>
            </div>
            <ImButton v-if="draft.misi.length < 12" variant="outline" size="sm" @click="addMisi"><Plus :size="16" />Tambah misi</ImButton>
          </fieldset>
          <fieldset class="ps-list">
            <legend>Tujuan</legend>
            <div v-for="(_, index) in draft.tujuan" :key="index" class="ps-row">
              <ImField v-model="draft.tujuan[index]" :label="`Tujuan ${index + 1}`" :maxlength="300" :error="error(`tujuan.${index}`)" />
              <button type="button" class="ps-remove" :aria-label="`Hapus tujuan ${index + 1}`" @click="draft.tujuan.splice(index, 1)"><X :size="18" /></button>
            </div>
            <ImButton v-if="draft.tujuan.length < 12" variant="outline" size="sm" @click="addTujuan"><Plus :size="16" />Tambah tujuan</ImButton>
          </fieldset>
          <ImField v-model="draft.moto" label="Moto" placeholder="Profesional, syar'i, dan biaya terjangkau." :error="error('moto')" :maxlength="160" class="ps-gap" />
        </div>
      </ImCard>

      <ImCard :title="school ? 'Profil sekolah' : 'Profil yayasan'" description="Halaman Profil: sejarah, nilai dan gambaran umum.">
        <RichTextEditor v-model="draft.profil" label="Isi profil" :error="error('profil')" />
      </ImCard>

      <ImCard :title="`Prakata ${head}`" description="Sambutan di beranda, dengan foto dan nama.">
        <div class="ps-grid">
          <div class="ps-stack">
            <ImField v-model="draft.prakata.name" :label="`Nama ${head}`" :error="error('prakata.name')" :maxlength="120" />
            <ImField v-model="draft.prakata.role" label="Jabatan" :placeholder="school ? `Kepala ${PORTAL_INFO[portal].name}` : 'Ketua Yayasan Insan Mulia'" :maxlength="120" />
          </div>
          <MediaImageField v-model="draft.prakata.photoId" :label="`Foto ${head}`" :error="error('prakata.photoId')" aspect="4 / 5" />
        </div>
        <RichTextEditor v-model="draft.prakata.body" label="Teks prakata" :error="error('prakata.body')" compact class="ps-gap" />
      </ImCard>

      <ImCard title="Kontak dan lokasi" description="Tampil di kaki setiap halaman dan halaman Kontak.">
        <div class="ps-grid ps-grid--even">
          <ImField v-model="draft.contact.address" label="Alamat" multiline :rows="2" :error="error('contact.address')" :maxlength="300" />
          <ImField v-model="draft.contact.area" label="Kecamatan dan kabupaten" placeholder="Bululawang, Kabupaten Malang, Jawa Timur" :maxlength="160" />
          <ImField v-model="draft.contact.phone" label="Telepon" type="tel" inputmode="tel" :error="error('contact.phone')" :maxlength="40" />
          <ImField v-model="draft.contact.whatsapp" label="WhatsApp" inputmode="tel" placeholder="6281234567890" hint="Diawali kode negara, tanpa spasi." :error="error('contact.whatsapp')" :maxlength="20" />
          <ImField v-model="draft.contact.email" label="Email" type="email" inputmode="email" :error="error('contact.email')" />
          <ImField v-model="draft.contact.mapQuery" label="Lokasi di peta" placeholder="SDIT Insan Mulia Bululawang" hint="Nama tempat atau alamat seperti dicari di Google Maps." :maxlength="300" />
          <ImField v-model="draft.contact.instagram" label="Instagram" type="url" inputmode="url" :error="error('contact.instagram')" placeholder="https://instagram.com/…" :maxlength="300" />
          <ImField v-model="draft.contact.facebook" label="Facebook" type="url" inputmode="url" :error="error('contact.facebook')" :maxlength="300" />
          <ImField v-model="draft.contact.youtube" label="YouTube" type="url" inputmode="url" :error="error('contact.youtube')" :maxlength="300" />
          <ImField v-model="draft.contact.tiktok" label="TikTok" type="url" inputmode="url" :error="error('contact.tiktok')" :maxlength="300" />
        </div>
      </ImCard>

      <ImCard
        title="Teks halaman lain"
        :description="
          school
            ? 'Judul dan paragraf pembuka tiap halaman, juga judul-judul di halaman PPDB dan formulir pendaftaran. Teks yang dikosongkan memakai kalimat bawaan yang tertulis di kotaknya.'
            : 'Judul dan paragraf pembuka tiap halaman. Teks yang dikosongkan memakai kalimat bawaan yang tertulis di kotaknya.'
        "
      >
        <SectionTextsEditor v-model="draft.pages" :sections="pageSections(portal)" path="settings.pages.text" :errors="errors" />
      </ImCard>

      <ImCard v-if="school" title="Brosur PPDB" description="Berkas brosur yang bisa diunduh di halaman pengumuman PPDB. Biaya, jadwal, dan syarat diatur di menu PPDB.">
        <MediaFileField
          v-model="draft.ppdb.brochureFileId"
          label="Brosur"
          :file="draft.ppdb.brochureFileId ? record?.files[draft.ppdb.brochureFileId] : undefined"
          :error="error('ppdb.brochureFileId')"
        />
      </ImCard>

      <div class="ps-bar">
        <span v-if="record?.updatedAt" class="ps-saved">Disimpan {{ dateTimeShort(record.updatedAt) }}</span>
        <span v-if="dirty" class="ps-dirty">Ada perubahan yang belum disimpan</span>
        <ImButton type="submit" :loading="saving" :disabled="!dirty && record?.revision !== 0">Simpan pengaturan</ImButton>
      </div>
    </form>

    <ImDialog :open="leaving !== null" title="Tinggalkan tanpa menyimpan?" size="sm" @close="answerLeave(false)">
      <p class="ps-warning">Perubahan yang belum disimpan akan hilang.</p>
      <template #footer>
        <ImButton variant="outline" @click="answerLeave(false)">Tetap di sini</ImButton>
        <ImButton variant="danger" @click="answerLeave(true)">Tinggalkan</ImButton>
      </template>
    </ImDialog>
  </ImPage>
</template>

<style scoped>
.ps-state { display: grid; place-items: center; padding: 56px 0; }
.ps { display: grid; gap: 18px; }
.ps-stack { display: grid; gap: 16px; }
.ps-grid { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 20px; align-items: start; }
.ps-grid--even { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.ps-gap { margin-top: 18px; }
.ps-list { display: grid; gap: 12px; margin: 20px 0 0; padding: 0; border: 0; }
.ps-list legend { margin-bottom: 10px; padding: 0; font-size: 14.5px; font-weight: 700; }
.ps-list legend span { color: var(--im-mute); font-weight: 500; }
.ps-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: end; }
.ps-row--stat { grid-template-columns: 120px minmax(0, 1fr) auto; }
.ps-remove { display: grid; width: 44px; height: 48px; place-items: center; border-radius: 12px; color: var(--im-mute); }
.ps-remove:hover { background: var(--im-red-soft); color: var(--im-red); }
.ps-bar {
  position: sticky;
  bottom: calc(12px + var(--im-safe-bottom));
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--im-line);
  border-radius: var(--im-radius-l);
  background: var(--im-card);
  box-shadow: var(--im-shadow-pop);
}
.ps-saved { margin-right: auto; color: var(--im-mute); font-size: 13px; }
.ps-dirty { color: var(--im-ink-2); font-size: 13.5px; font-weight: 700; }
.ps-warning { margin: 0; color: var(--im-ink-2); }
@media (max-width: 899px) {
  .ps-grid, .ps-grid--even { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 719px) {
  .ps-saved, .ps-dirty { display: none; }
  .ps-row--stat { grid-template-columns: 90px minmax(0, 1fr) auto; }
}
</style>
