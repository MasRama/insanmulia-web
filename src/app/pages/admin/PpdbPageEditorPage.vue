<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthSession } from '../../../features/auth/web';
import { pageSections, PORTAL_INFO, type HomeTextDef, type Portal } from '../../../features/content/web';
import { MediaFileField } from '../../../features/media/web';
import { adminPageOf } from '../../admin-pages';
import { canEnter } from '../../navigation';
import EditorPart from './EditorPart.vue';
import PageEditor from './PageEditor.vue';
import { usePortalSettings } from './portal-settings';
import TextFields from './TextFields.vue';

/**
 * A school's PPDB announcement (the link shared on WhatsApp) and its
 * registration form, part by part: their headings and the brochure. Fees,
 * waves, steps and contacts are the committee's, in the PPDB settings.
 */
const props = defineProps<{ portal: Exclude<Portal, 'yayasan'> }>();
const state = usePortalSettings(() => props.portal);
const { draft, error, errors, record } = state;
const session = useAuthSession();
const router = useRouter();

const page = computed(() => adminPageOf(props.portal, 'halaman-ppdb')!);
const sections = computed(() => pageSections(props.portal));
const pick = (section: string, ...keys: string[]): HomeTextDef[] => {
  const texts = sections.value.find((candidate) => candidate.key === section)?.texts ?? [];
  return keys.flatMap((key) => texts.filter((text) => text.key === `${section}.${key}`));
};
const formTexts = computed(() => sections.value.find((section) => section.key === 'daftar')?.texts ?? []);

const parts = [
  { key: 'kepala', label: 'Kepala halaman' },
  { key: 'biaya', label: 'Biaya' },
  { key: 'cara', label: 'Cara mendaftar' },
  { key: 'mengenal', label: 'Mengenal sekolah' },
  { key: 'narahubung', label: 'Narahubung dan brosur' },
  { key: 'tanya', label: 'Tanya jawab' },
  { key: 'ajakan', label: 'Ajakan daftar' },
  { key: 'formulir', label: 'Halaman formulir' },
];
const settingsLink = computed(() =>
  canEnter(router.resolve({ name: 'ppdb-settings' }).meta, session.allows) ? { label: 'Atur biaya, gelombang, dan narahubung di Pengaturan PPDB', to: { name: 'ppdb-settings' } } : undefined,
);
</script>

<template>
  <PageEditor
    :state="state"
    :portal="portal"
    title="PPDB"
    :description="`Pengumuman dan formulir pendaftaran ${PORTAL_INFO[portal].name}, urut seperti di situs.`"
    :site-path="page.sitePath"
    :parts="parts"
  >
    <EditorPart id="kepala" :number="1" title="Kepala halaman" note="Judul pengumuman. Tahun ajaran, gelombang, dan biaya diisi panitia di Pengaturan PPDB." :elsewhere="settingsLink">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'title')" path="settings.pages.text" :errors="errors" />
    </EditorPart>
    <EditorPart id="biaya" :number="2" title="Biaya" note="Judul di atas tabel biaya per gelombang.">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'feesKick', 'feesTitle')" path="settings.pages.text" :errors="errors" />
    </EditorPart>
    <EditorPart id="cara" :number="3" title="Cara mendaftar" note="Kotak daftar online dan datang langsung.">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'waysKick', 'onlineTitle', 'offlineTitle', 'bringTitle', 'hoursTitle')" path="settings.pages.text" :errors="errors" />
    </EditorPart>
    <EditorPart id="mengenal" :number="4" title="Mengenal sekolah" note="Daftar program, fasilitas, dan pengembangan diri yang terbit.">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'aboutKick', 'aboutTitle', 'programTitle', 'fasilitasTitle', 'pengembanganTitle')" path="settings.pages.text" :errors="errors" />
    </EditorPart>
    <EditorPart id="narahubung" :number="5" title="Narahubung dan brosur" note="Nomor WhatsApp panitia, media sosial, dan brosur yang bisa diunduh.">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'askKick', 'askTitle', 'askText')" path="settings.pages.text" :errors="errors" />
      <MediaFileField
        v-model="draft.ppdb.brochureFileId"
        label="Brosur PPDB"
        :file="draft.ppdb.brochureFileId ? record?.files[draft.ppdb.brochureFileId] : undefined"
        :error="error('ppdb.brochureFileId')"
      />
    </EditorPart>
    <EditorPart id="tanya" :number="6" title="Tanya jawab" note="Pertanyaan seputar PPDB dari halaman Tanya jawab sekolah.">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'faqKick', 'faqTitle')" path="settings.pages.text" :errors="errors" />
    </EditorPart>
    <EditorPart id="ajakan" :number="7" title="Ajakan daftar" note="Blok terakhir dengan tombol menuju formulir.">
      <TextFields v-model="draft.pages" :texts="pick('ppdb', 'ctaKick', 'ctaTitle', 'ctaText')" path="settings.pages.text" :errors="errors" />
    </EditorPart>
    <EditorPart id="formulir" :number="8" title="Halaman formulir" note="Halaman pendaftaran online: kepala halaman dan kotak di samping formulir. Isian formulir dan berkasnya mengikuti Pengaturan PPDB.">
      <TextFields v-model="draft.pages" :texts="formTexts" path="settings.pages.text" :errors="errors" />
    </EditorPart>
  </PageEditor>
</template>
