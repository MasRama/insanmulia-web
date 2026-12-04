<script setup lang="ts">
import { Plus, X } from '@lucide/vue';
import { computed } from 'vue';
import { pageSections, PORTAL_INFO, RichTextEditor, type HomeTextDef, type Portal } from '../../../features/content/web';
import { MediaImageField } from '../../../features/media/web';
import { ImButton, ImField } from '../../../shared/ui';
import { adminPageOf } from '../../admin-pages';
import EditorPart from './EditorPart.vue';
import PageEditor from './PageEditor.vue';
import { usePortalSettings } from './portal-settings';
import TextFields from './TextFields.vue';

/**
 * A portal's Profil page, part by part: its heading, the profile itself,
 * vision, mission, aims and motto, the head's welcome, and on the Yayasan
 * its two schools and the boxes under them. Vision, mission and the welcome
 * also show on Beranda, which sends the school here to change them.
 */
const props = defineProps<{ portal: Portal }>();
const state = usePortalSettings(() => props.portal);
const { draft, error, errors } = state;

const school = computed(() => props.portal !== 'yayasan');
const head = computed(() => (school.value ? 'kepala sekolah' : 'ketua yayasan'));
const page = computed(() => adminPageOf(props.portal, 'profil')!);
const texts = computed(() => pageSections(props.portal).find((section) => section.key === 'profil')!.texts);
const pick = (...keys: string[]): HomeTextDef[] => keys.flatMap((key) => texts.value.filter((text) => text.key === `profil.${key}`));

const parts = computed(() => [
  { key: 'kepala', label: 'Kepala halaman' },
  { key: 'isi', label: school.value ? 'Profil sekolah' : 'Profil yayasan' },
  { key: 'visi', label: 'Visi, misi, tujuan, moto' },
  { key: 'prakata', label: school.value ? 'Prakata kepala sekolah' : 'Sambutan ketua yayasan' },
  ...(school.value
    ? []
    : [
        { key: 'sekolah', label: 'Sekolah di bawah yayasan' },
        { key: 'kotak', label: 'Kotak PPDB dan Kontak' },
      ]),
]);
const number = (key: string) => parts.value.findIndex((part) => part.key === key) + 1;

function addLine(list: string[]): void {
  if (list.length < 12) list.push('');
}
</script>

<template>
  <PageEditor
    :state="state"
    :portal="portal"
    title="Profil"
    :description="`Profil, visi, misi, dan sambutan ${PORTAL_INFO[portal].name}, urut seperti di situs.`"
    :site-path="page.sitePath"
    :parts="parts"
  >
    <EditorPart id="kepala" :number="number('kepala')" title="Kepala halaman" note="Judul dan paragraf di paling atas. Paragraf yang dikosongkan memakai Slogan singkat dari Beranda.">
      <TextFields v-model="draft.pages" :texts="pick('kick', 'title', 'intro')" path="settings.pages.text" :errors="errors" />
    </EditorPart>

    <EditorPart id="isi" :number="number('isi')" :title="school ? 'Profil sekolah' : 'Profil yayasan'" note="Sejarah, nilai, dan gambaran umum.">
      <RichTextEditor v-model="draft.profil" label="Isi profil" :error="error('profil')" />
    </EditorPart>

    <EditorPart id="visi" :number="number('visi')" title="Visi, misi, tujuan, moto" :note="school ? 'Juga tampil di Beranda: visi di kartu atas, misi di bagian prakata, moto dan tujuan di bagiannya sendiri.' : 'Juga tampil di Beranda, pada bagian Visi dan misi.'">
      <ImField v-model="draft.visi" label="Visi" multiline :rows="2" :error="error('visi')" :maxlength="400" />
      <fieldset class="pr-list">
        <legend>Misi</legend>
        <div v-for="(_, index) in draft.misi" :key="index" class="pr-row">
          <ImField v-model="draft.misi[index]" :label="`Misi ${index + 1}`" :maxlength="300" :error="error(`misi.${index}`)" />
          <button type="button" class="pr-remove" :aria-label="`Hapus misi ${index + 1}`" @click="draft.misi.splice(index, 1)"><X :size="18" /></button>
        </div>
        <ImButton v-if="draft.misi.length < 12" variant="outline" size="sm" @click="addLine(draft.misi)"><Plus :size="16" />Tambah misi</ImButton>
      </fieldset>
      <fieldset class="pr-list">
        <legend>Tujuan</legend>
        <div v-for="(_, index) in draft.tujuan" :key="index" class="pr-row">
          <ImField v-model="draft.tujuan[index]" :label="`Tujuan ${index + 1}`" :maxlength="300" :error="error(`tujuan.${index}`)" />
          <button type="button" class="pr-remove" :aria-label="`Hapus tujuan ${index + 1}`" @click="draft.tujuan.splice(index, 1)"><X :size="18" /></button>
        </div>
        <ImButton v-if="draft.tujuan.length < 12" variant="outline" size="sm" @click="addLine(draft.tujuan)"><Plus :size="16" />Tambah tujuan</ImButton>
      </fieldset>
      <ImField v-model="draft.moto" label="Moto" placeholder="Profesional, syar'i, dan biaya terjangkau." :error="error('moto')" :maxlength="160" />
      <TextFields v-model="draft.pages" :texts="pick('visiKick', 'misiKick', 'tujuanKick', 'motoKick')" path="settings.pages.text" :errors="errors" />
    </EditorPart>

    <EditorPart id="prakata" :number="number('prakata')" :title="school ? 'Prakata kepala sekolah' : 'Sambutan ketua yayasan'" :note="school ? 'Juga tampil di Beranda, bersama misi sekolah.' : 'Sambutan dengan foto dan nama.'">
      <div class="pr-grid">
        <div class="pr-stack">
          <ImField v-model="draft.prakata.name" :label="`Nama ${head}`" :error="error('prakata.name')" :maxlength="120" />
          <ImField v-model="draft.prakata.role" label="Jabatan" :placeholder="school ? `Kepala ${PORTAL_INFO[portal].name}` : 'Ketua Yayasan Insan Mulia'" :maxlength="120" />
        </div>
        <MediaImageField v-model="draft.prakata.photoId" :label="`Foto ${head}`" :error="error('prakata.photoId')" aspect="4 / 5" />
      </div>
      <RichTextEditor v-model="draft.prakata.body" label="Teks sambutan" :error="error('prakata.body')" compact />
      <TextFields v-model="draft.pages" :texts="pick('prakataKick')" path="settings.pages.text" :errors="errors" />
    </EditorPart>

    <template v-if="!school">
      <EditorPart id="sekolah" :number="number('sekolah')" title="Sekolah di bawah yayasan" note="Kartu SDIT dan PAUD. Slogannya diubah di Beranda tiap sekolah.">
        <TextFields v-model="draft.pages" :texts="pick('schoolsKick', 'schoolsTitle')" path="settings.pages.text" :errors="errors" />
      </EditorPart>
      <EditorPart id="kotak" :number="number('kotak')" title="Kotak PPDB dan Kontak" note="Dua kotak tautan di akhir halaman.">
        <TextFields v-model="draft.pages" :texts="pick('ppdbTitle', 'ppdbText', 'kontakTitle', 'kontakText')" path="settings.pages.text" :errors="errors" />
      </EditorPart>
    </template>
  </PageEditor>
</template>

<style scoped>
.pr-grid { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 20px; align-items: start; }
.pr-stack { display: grid; gap: 16px; }
.pr-list { display: grid; gap: 12px; margin: 0; padding: 0; border: 0; }
.pr-list legend { margin-bottom: 10px; padding: 0; font-size: 14.5px; font-weight: 700; }
.pr-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: end; }
.pr-remove { display: grid; width: 44px; height: 48px; place-items: center; border-radius: 12px; color: var(--im-mute); }
.pr-remove:hover { background: var(--im-red-soft); color: var(--im-red); }
@media (max-width: 899px) {
  .pr-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
