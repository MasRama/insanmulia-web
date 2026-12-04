<script setup lang="ts">
import { computed } from 'vue';
import { pageSections, PORTAL_INFO, type Portal } from '../../../features/content/web';
import { ImField } from '../../../shared/ui';
import { adminPageOf } from '../../admin-pages';
import EditorPart from './EditorPart.vue';
import PageEditor from './PageEditor.vue';
import { usePortalSettings } from './portal-settings';
import TextFields from './TextFields.vue';

/** A portal's Kontak page: its heading, then the address, numbers, map and social links, which every page's footer shows too. */
const props = defineProps<{ portal: Portal }>();
const state = usePortalSettings(() => props.portal);
const { draft, error, errors } = state;

const page = computed(() => adminPageOf(props.portal, 'kontak')!);
const heading = computed(() => pageSections(props.portal).find((section) => section.key === 'kontak')!);
const parts = [
  { key: 'kepala', label: 'Kepala halaman' },
  { key: 'kontak', label: 'Kontak dan lokasi' },
];
</script>

<template>
  <PageEditor
    :state="state"
    :portal="portal"
    title="Kontak"
    :description="`Alamat, nomor, dan lokasi ${PORTAL_INFO[portal].name}.`"
    :site-path="page.sitePath"
    :parts="parts"
  >
    <EditorPart id="kepala" :number="1" title="Kepala halaman" note="Judul dan paragraf di paling atas halaman Kontak.">
      <TextFields v-model="draft.pages" :texts="heading.texts" path="settings.pages.text" :errors="errors" />
    </EditorPart>

    <EditorPart id="kontak" :number="2" title="Kontak dan lokasi" note="Tampil di halaman Kontak dan di kaki setiap halaman situs ini.">
      <div class="ke-grid">
        <ImField v-model="draft.contact.address" label="Alamat" multiline :rows="2" :error="error('contact.address')" :maxlength="300" />
        <ImField v-model="draft.contact.area" label="Kecamatan dan kabupaten" placeholder="Bululawang, Kabupaten Malang, Jawa Timur" :maxlength="160" />
        <ImField v-model="draft.contact.phone" label="Telepon" type="tel" inputmode="tel" :error="error('contact.phone')" :maxlength="40" />
        <ImField v-model="draft.contact.whatsapp" label="WhatsApp" inputmode="tel" placeholder="6281234567890" hint="Diawali kode negara, tanpa spasi." :error="error('contact.whatsapp')" :maxlength="20" />
        <ImField v-model="draft.contact.email" label="Email" type="email" inputmode="email" :error="error('contact.email')" />
        <ImField v-model="draft.contact.mapQuery" label="Lokasi di peta" placeholder="SDIT Insan Mulia Bululawang" hint="Nama tempat atau alamat seperti dicari di Google Maps." :maxlength="300" />
        <ImField v-model="draft.contact.instagram" label="Instagram" type="url" inputmode="url" :error="error('contact.instagram')" placeholder="instagram.com/namasekolah" :maxlength="300" />
        <ImField v-model="draft.contact.facebook" label="Facebook" type="url" inputmode="url" :error="error('contact.facebook')" :maxlength="300" />
        <ImField v-model="draft.contact.youtube" label="YouTube" type="url" inputmode="url" :error="error('contact.youtube')" :maxlength="300" />
        <ImField v-model="draft.contact.tiktok" label="TikTok" type="url" inputmode="url" :error="error('contact.tiktok')" :maxlength="300" />
      </div>
    </EditorPart>
  </PageEditor>
</template>

<style scoped>
.ke-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
@media (max-width: 719px) {
  .ke-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
