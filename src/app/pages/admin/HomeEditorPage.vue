<script setup lang="ts">
import { Plus, X } from '@lucide/vue';
import { computed } from 'vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { useAuthSession } from '../../../features/auth/web';
import { heroFallback, homeSections, PORTAL_INFO, type HomeSectionDef, type Portal } from '../../../features/content/web';
import { MediaImageField } from '../../../features/media/web';
import { ImButton, ImField } from '../../../shared/ui';
import { adminPageOf } from '../../admin-pages';
import { portalRoute } from '../../content-admin';
import { canEnter } from '../../navigation';
import EditorPart from './EditorPart.vue';
import PageEditor from './PageEditor.vue';
import { usePortalSettings } from './portal-settings';
import TextFields from './TextFields.vue';

/**
 * A portal's Beranda, part by part as it stands on the site: the top with
 * its heading, photo and numbers, the profile video, then each section with
 * its words and a switch to take it off. A section filled from another page
 * says where that page is edited.
 */
const props = defineProps<{ portal: Portal }>();
const state = usePortalSettings(() => props.portal);
const { draft, error, errors } = state;
const session = useAuthSession();
const router = useRouter();

const sections = computed(() => homeSections(props.portal));
const parts = computed(() => sections.value.map((section) => ({ key: section.key, label: section.label })));
const page = computed(() => adminPageOf(props.portal, 'beranda')!);

const shown = (key: string) => !draft.home.hidden.includes(key);
function setShown(key: string, value: boolean): void {
  draft.home.hidden = value ? draft.home.hidden.filter((entry) => entry !== key) : [...draft.home.hidden, key];
}

// Where a section's items or words are edited, when that is another admin page.
const LIST_OF: Record<string, string> = { news: 'berita', gallery: 'galeri', program: 'program', pengembangan: 'pengembangan', prestasi: 'prestasi', faq: 'faq' };
function elsewhere(section: HomeSectionDef): { label: string; to: RouteLocationRaw } | undefined {
  const routes = portalRoute(props.portal);
  const list = LIST_OF[section.key];
  if (list) {
    const target = adminPageOf(props.portal, list);
    return target ? { label: `Atur isi ${target.label}`, to: target.route } : undefined;
  }
  if (['visimisi', 'prakata', 'tujuan'].includes(section.key)) return { label: 'Ubah isinya di halaman Profil', to: { name: routes.profil } };
  if (section.key === 'ppdb') {
    if (props.portal !== 'yayasan') return { label: 'Ubah halaman PPDB', to: { name: routes['halaman-ppdb'] } };
    const settings = router.resolve({ name: 'ppdb-settings' });
    return canEnter(settings.meta, session.allows) ? { label: 'Atur biaya dan jadwal PPDB', to: { name: 'ppdb-settings' } } : undefined;
  }
  return undefined;
}

function addStat(): void {
  if (draft.stats.length < 4) draft.stats.push({ value: '', label: '' });
}
</script>

<template>
  <PageEditor
    :state="state"
    :portal="portal"
    title="Beranda"
    :description="`Halaman pertama ${PORTAL_INFO[portal].name}. Bagian di bawah urut sama seperti di situs, dari atas ke bawah.`"
    :site-path="page.sitePath"
    :parts="parts"
  >
    <EditorPart
      v-for="(section, index) in sections"
      :id="section.key"
      :key="section.key"
      :number="index + 1"
      :title="section.label"
      :note="section.note"
      :elsewhere="elsewhere(section)"
      :shown="section.hideable ? shown(section.key) : undefined"
      @update:shown="(value?: boolean) => setShown(section.key, value !== false)"
    >
      <template v-if="section.key === 'hero'">
        <div class="he-grid">
          <div class="he-stack">
            <ImField v-model="draft.heroTitle" label="Judul besar" :placeholder="heroFallback(portal).title" :error="error('heroTitle')" hint="Apit kata dengan bintang, misalnya *bertaqwa*, agar tampil berwarna." :maxlength="140" />
            <ImField v-model="draft.heroIntro" label="Paragraf pembuka" multiline :rows="4" :placeholder="heroFallback(portal).intro" :error="error('heroIntro')" :maxlength="400" />
          </div>
          <MediaImageField v-model="draft.heroImageId" label="Foto utama" :error="error('heroImageId')" aspect="4 / 3" />
        </div>
        <TextFields v-model="draft.home" :texts="section.texts" path="settings.home.text" :errors="errors" />
        <div class="he-pair">
          <ImField v-model="draft.tagline" label="Slogan singkat" :hint="portal === 'yayasan' ? 'Pembuka halaman Profil selama paragrafnya kosong.' : 'Tampil di kartu sekolah pada Beranda Yayasan dan di judul tab browser.'" :error="error('tagline')" :maxlength="160" />
          <ImField v-model="draft.accreditation" label="Akreditasi" placeholder="A" hint="Tampil sebagai angka pertama." :error="error('accreditation')" :maxlength="10" />
        </div>
        <fieldset class="he-list">
          <legend>Angka unggulan <span>(paling banyak 4)</span></legend>
          <div v-for="(stat, at) in draft.stats" :key="at" class="he-row">
            <ImField v-model="stat.value" :label="`Angka ${at + 1}`" placeholder="Juz 30" :maxlength="16" />
            <ImField v-model="stat.label" label="Keterangan" placeholder="Hafalan juz 30" :maxlength="60" />
            <button type="button" class="he-remove" :aria-label="`Hapus angka ${at + 1}`" @click="draft.stats.splice(at, 1)"><X :size="18" /></button>
          </div>
          <ImButton v-if="draft.stats.length < 4" variant="outline" size="sm" @click="addStat"><Plus :size="16" />Tambah angka</ImButton>
        </fieldset>
      </template>
      <template v-else-if="section.key === 'video'">
        <div class="he-grid">
          <ImField
            v-model="draft.video.url"
            label="Tautan video YouTube"
            type="url"
            inputmode="url"
            placeholder="youtu.be/…"
            hint="Unggah video ke YouTube sekolah, lalu tempel tautannya di sini."
            :error="error('video.url')"
            :maxlength="300"
          />
          <MediaImageField v-model="draft.video.posterId" label="Gambar sampul (opsional)" hint="Tanpa gambar sampul, situs memakai gambar dari YouTube." :error="error('video.posterId')" aspect="16 / 9" />
        </div>
        <TextFields v-model="draft.home" :texts="section.texts" path="settings.home.text" :errors="errors" />
      </template>
      <TextFields v-else-if="section.texts.length" v-model="draft.home" :texts="section.texts" path="settings.home.text" :errors="errors" />
    </EditorPart>
  </PageEditor>
</template>

<style scoped>
.he-grid { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 20px; align-items: start; }
.he-stack { display: grid; gap: 16px; }
.he-pair { display: grid; grid-template-columns: minmax(0, 1fr) 160px; gap: 16px; }
.he-list { display: grid; gap: 12px; margin: 0; padding: 0; border: 0; }
.he-list legend { margin-bottom: 10px; padding: 0; font-size: 14.5px; font-weight: 700; }
.he-list legend span { color: var(--im-mute); font-weight: 500; }
.he-row { display: grid; grid-template-columns: 120px minmax(0, 1fr) auto; gap: 10px; align-items: end; }
.he-remove { display: grid; width: 44px; height: 48px; place-items: center; border-radius: 12px; color: var(--im-mute); }
.he-remove:hover { background: var(--im-red-soft); color: var(--im-red); }
@media (max-width: 899px) {
  .he-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 719px) {
  .he-pair { grid-template-columns: minmax(0, 1fr); }
  .he-row { grid-template-columns: 90px minmax(0, 1fr) auto; }
}
</style>
