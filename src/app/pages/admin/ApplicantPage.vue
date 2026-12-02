<script setup lang="ts">
import { ExternalLink, FileText, MessageCircle, Printer, Trash2 } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthSession } from '../../../features/auth/web';
import {
  applicationSections,
  documentPath,
  LEVEL_LABEL,
  phoneDisplay,
  ppdbRefusalText,
  requestedDocuments,
  STATUS_LABEL,
  STATUSES,
  type Application,
  type ApplicationStatus,
} from '../../../features/ppdb/web';
import { ImBadge, ImButton, ImCard, ImDialog, ImEmpty, ImField, ImNotice, ImPage, ImSelect, ImSpinner, dateTimeShort, showToast } from '../../../shared/ui';
import { ppdbClient } from '../../cms';

/**
 * One registration as the family sent it, section by section in the F-PD's
 * order, with the committee's status and note. Saving checks the version that was opened, so two committee members
 * never overwrite each other unknowingly.
 */
const props = defineProps<{ id: string }>();
const router = useRouter();
const session = useAuthSession();
const manages = computed(() => session.can('ppdb.manage'));

const application = ref<Application | null>(null);
const loading = ref(true);
const loadError = ref<string | null>(null);
const status = ref<ApplicationStatus>('baru');
const note = ref('');
/** After a stale save: the note another member saved meanwhile, when it differs from this draft. */
const theirNote = ref<string | null>(null);
const noteHint = computed(() =>
  theirNote.value === null ? 'Hanya terlihat oleh panitia, ikut di file unduhan.' : `Catatan yang baru disimpan panitia lain: ${theirNote.value || '(kosong)'}`,
);
const saving = ref(false);
const confirming = ref(false);
const removing = ref(false);

function show(next: Application): void {
  application.value = next;
  status.value = next.status;
  note.value = next.note;
  theirNote.value = null;
}

async function load(): Promise<void> {
  loading.value = true;
  const result = await ppdbClient.get(props.id);
  loading.value = false;
  if (!result.ok) {
    loadError.value = ppdbRefusalText(result);
    return;
  }
  loadError.value = null;
  show(result.data.application);
}
watch(() => props.id, () => void load(), { immediate: true });

const changed = computed(() => Boolean(application.value) && (status.value !== application.value!.status || note.value !== application.value!.note));

async function save(): Promise<void> {
  const current = application.value;
  if (!current || saving.value) return;
  saving.value = true;
  const result = await ppdbClient.review(current.id, { status: status.value, note: note.value, revision: current.revision });
  saving.value = false;
  if (result.ok) {
    show(result.data.application);
    showToast('Status pendaftar disimpan.', 'good');
    return;
  }
  if (result.code === 'STALE_REVISION' && result.current) {
    // Keep what this member chose; show the newer version underneath so they can decide.
    const mine = { status: status.value, note: note.value };
    const current = result.current as Application;
    application.value = current;
    status.value = mine.status;
    note.value = mine.note;
    theirNote.value = current.note === mine.note ? null : current.note;
    showToast(ppdbRefusalText(result), 'warn');
    return;
  }
  showToast(ppdbRefusalText(result), 'bad');
}

async function remove(): Promise<void> {
  const current = application.value;
  if (!current || removing.value) return;
  removing.value = true;
  const result = await ppdbClient.remove(current.id);
  removing.value = false;
  if (!result.ok) {
    showToast(ppdbRefusalText(result), 'bad');
    return;
  }
  confirming.value = false;
  showToast(`Data ${current.code} dihapus.`, 'good');
  await router.push({ name: 'ppdb', query: { jenjang: current.level } });
}

const STATUS_TONE: Record<ApplicationStatus, 'orange' | 'sun' | 'green' | 'gray'> = { baru: 'orange', diverifikasi: 'sun', diterima: 'green', ditolak: 'gray' };
const STATUS_OPTIONS = STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }));

const whatsapp = (phone: string) => `https://wa.me/${phone}`;
// The first section heads the card with the level and status; the rest follow as their own cards.
const sections = computed(() => (application.value ? applicationSections(application.value) : []));
// What the school asks for, in its order, with what the family sent.
const documents = computed(() => {
  const current = application.value;
  if (!current) return [];
  return requestedDocuments(current).map((requirement) => {
    const sent = current.documents.find((item) => item.kind === requirement.kind);
    return { ...requirement, sent, url: sent ? documentPath(current.id, requirement.kind) : null };
  });
});
const missingRequired = computed(() => documents.value.filter((item) => item.required && !item.sent).length);
</script>

<template>
  <ImPage
    :title="application ? application.student.name : 'Pendaftar'"
    :description="application ? `${application.code} · daftar ${dateTimeShort(application.createdAt)}` : undefined"
    :back="{ label: 'Pendaftar PPDB', to: { name: 'ppdb', query: application ? { jenjang: application.level } : {} } }"
  >
    <template v-if="application" #actions>
      <ImButton variant="outline" :href="whatsapp(application.contact.phone)"><MessageCircle :size="18" />WhatsApp {{ phoneDisplay(application.contact.phone) }}</ImButton>
      <ImButton variant="dark" :to="{ name: 'ppdb-applicant-print', params: { id: application.id } }"><Printer :size="18" />Cetak biodata dan berkas</ImButton>
    </template>

    <div v-if="loading && !application" class="apl-state"><ImSpinner /></div>
    <ImEmpty v-else-if="loadError" title="Tidak bisa dibuka" :text="loadError">
      <ImButton variant="outline" :to="{ name: 'ppdb' }">Kembali ke daftar</ImButton>
    </ImEmpty>
    <div v-else-if="application" class="apl">
      <div class="apl-main">
        <ImCard v-for="(section, index) in sections" :key="section.title" :title="index === 0 ? undefined : section.title">
          <header v-if="index === 0" class="apl-head">
            <span class="apl-level" :class="`apl-level--${application.level}`">{{ LEVEL_LABEL[application.level] }}</span>
            <h2>{{ section.title }}</h2>
            <ImBadge :tone="STATUS_TONE[application.status]" dot>{{ STATUS_LABEL[application.status] }}</ImBadge>
          </header>
          <dl class="apl-rows">
            <div v-for="[label, value] in section.rows" :key="label">
              <dt>{{ label }}</dt>
              <dd v-if="label === 'Nomor HP'"><a class="apl-link" :href="whatsapp(application.contact.phone)">{{ value }}</a></dd>
              <dd v-else class="apl-pre">{{ value }}</dd>
            </div>
          </dl>
        </ImCard>
        <ImCard title="Berkas" :description="missingRequired ? `${missingRequired} berkas wajib belum ada; minta lewat WhatsApp.` : 'Klik berkas untuk membukanya ukuran penuh.'">
          <ul class="apl-docs">
            <li v-for="item in documents" :key="item.kind">
              <a v-if="item.url && item.sent?.type === 'image/jpeg'" :href="item.url" target="_blank" rel="noopener" class="apl-doc">
                <img :src="item.url" :alt="item.label" loading="lazy" class="apl-doc-thumb" />
                <span class="apl-doc-text"><b>{{ item.label }}</b><small>Foto · buka <ExternalLink :size="12" aria-hidden="true" /></small></span>
              </a>
              <a v-else-if="item.url" :href="item.url" target="_blank" rel="noopener" class="apl-doc">
                <span class="apl-doc-thumb apl-doc-pdf" aria-hidden="true"><FileText :size="24" /></span>
                <span class="apl-doc-text"><b>{{ item.label }}</b><small>PDF · buka <ExternalLink :size="12" aria-hidden="true" /></small></span>
              </a>
              <div v-else class="apl-doc" :class="{ 'apl-doc--missing': item.required }">
                <span class="apl-doc-thumb apl-doc-none" aria-hidden="true">–</span>
                <span class="apl-doc-text"><b>{{ item.label }}</b><small>{{ item.required ? 'Wajib, belum diunggah' : 'Belum diunggah (boleh menyusul)' }}</small></span>
              </div>
            </li>
          </ul>
        </ImCard>
      </div>

      <aside class="apl-side">
        <ImCard title="Status pendaftaran">
          <template v-if="manages">
            <form class="apl-form" @submit.prevent="save">
              <ImSelect :model-value="status" label="Status" :options="STATUS_OPTIONS" @update:model-value="status = $event as ApplicationStatus" />
              <ImField v-model="note" label="Catatan panitia" multiline :rows="5" :maxlength="2000" :hint="noteHint" />
              <ImButton type="submit" block :loading="saving" :disabled="!changed">Simpan status</ImButton>
            </form>
          </template>
          <template v-else>
            <p class="apl-status"><ImBadge :tone="STATUS_TONE[application.status]" dot>{{ STATUS_LABEL[application.status] }}</ImBadge></p>
            <p v-if="application.note" class="apl-note">{{ application.note }}</p>
            <ImNotice>Hanya pengurus PPDB yang bisa mengubah status.</ImNotice>
          </template>
          <p class="apl-updated">Diubah {{ dateTimeShort(application.updatedAt) }}</p>
        </ImCard>
        <ImButton v-if="manages" variant="danger" block @click="confirming = true"><Trash2 :size="18" />Hapus data pendaftar</ImButton>
      </aside>
    </div>

    <ImDialog :open="confirming" title="Hapus data pendaftar?" size="sm" @close="confirming = false">
      <p v-if="application">Data {{ application.student.name }} ({{ application.code }}) hilang permanen dan nomornya tidak dipakai lagi. Untuk pendaftar yang tidak lolos, pilih status Tidak diterima saja.</p>
      <template #footer>
        <ImButton variant="ghost" @click="confirming = false">Batal</ImButton>
        <ImButton variant="danger" :loading="removing" @click="remove">Hapus permanen</ImButton>
      </template>
    </ImDialog>
  </ImPage>
</template>

<style scoped>
.apl-state { display: grid; place-items: center; padding: 80px 0; }
.apl { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
.apl-main { display: grid; gap: 16px; min-width: 0; }
.apl-side { position: sticky; top: 88px; display: grid; gap: 12px; }
.apl-head { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.apl-head h2 { flex: 1; margin: 0; font-family: var(--im-display); font-size: 19px; font-weight: 800; }
.apl-level { display: grid; width: 44px; height: 44px; flex: none; place-items: center; border-radius: 12px; color: #fff; font-size: 13px; font-weight: 800; }
.apl-level--sd { background: var(--im-sd); }
.apl-level--paud { background: var(--im-paud); }
.apl-rows { margin: 0; }
.apl-rows > div { display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 12px; padding: 11px 0; border-top: 1px solid var(--im-line); }
.apl-rows dt { color: var(--im-mute); font-size: 14px; font-weight: 600; }
.apl-rows dd { margin: 0; overflow-wrap: anywhere; font-size: 15px; font-weight: 600; }
.apl-pre { white-space: pre-line; }
.apl-link { color: var(--im-sd-deep); text-decoration: underline; text-underline-offset: 3px; }
.apl-docs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
.apl-doc { display: flex; height: 100%; align-items: center; gap: 12px; padding: 10px; border: 1px solid var(--im-line); border-radius: var(--im-radius); color: var(--im-ink); }
a.apl-doc:hover { border-color: var(--im-line-strong); background: var(--im-paper); }
.apl-doc-thumb { display: grid; width: 64px; height: 64px; flex: none; place-items: center; border-radius: 10px; background: var(--im-paper); object-fit: cover; }
.apl-doc-pdf { background: var(--im-ink); color: #fff; }
.apl-doc-none { color: var(--im-mute); font-size: 20px; font-weight: 800; }
.apl-doc-text { display: grid; min-width: 0; gap: 2px; }
.apl-doc-text b { font-size: 14.5px; font-weight: 800; line-height: 1.3; }
.apl-doc-text small { display: inline-flex; align-items: center; gap: 4px; color: var(--im-mute); font-size: 13px; font-weight: 600; }
.apl-doc--missing .apl-doc-text small { color: var(--im-red); }
.apl-form { display: grid; gap: 14px; }
.apl-status { margin: 0 0 10px; }
.apl-note { margin: 0 0 12px; white-space: pre-line; font-size: 15px; }
.apl-updated { margin: 12px 0 0; color: var(--im-mute); font-size: 13px; }
@media (max-width: 959px) {
  .apl { grid-template-columns: minmax(0, 1fr); }
  .apl-side { position: static; order: -1; }
}
@media (max-width: 559px) {
  .apl-rows > div { grid-template-columns: minmax(0, 1fr); gap: 2px; padding: 9px 0; }
}
</style>
