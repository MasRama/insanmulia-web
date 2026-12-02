<script setup lang="ts">
import { ArrowLeft, Printer } from '@lucide/vue';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import {
  applicationSections,
  DOCUMENTS,
  documentPath,
  LEVEL_NAME,
  ppdbRefusalText,
  STATUS_LABEL,
  type Application,
  type StoredDocument,
} from '../../../features/ppdb/web';
import { ImButton, ImEmpty, ImSpinner } from '../../../shared/ui';
import { ppdbClient } from '../../cms';
import { LOGO } from '../../site/site';

/**
 * One registration ready for the school's paper file: the biodata on A4 in
 * the F-PD's order with room to sign, then each document the family sent on
 * its own page. PDFs are drawn page by page in the browser, so everything
 * comes out of the printer in one go.
 */
const props = defineProps<{ id: string }>();

const application = ref<Application | null>(null);
const loadError = ref<string | null>(null);

interface Attachment {
  key: string;
  title: string;
  /** Image addresses: the photo itself, or each drawn page of a PDF. */
  pages: string[];
  failed: boolean;
}
const attachments = ref<Attachment[]>([]);
const preparing = ref(true);
const objectUrls: string[] = [];

/** Pages of a PDF beyond this are left for the committee to open on screen. */
const PDF_PAGE_LIMIT = 6;

async function drawPdf(url: string): Promise<string[]> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`Document answered ${response.status}`);
  const task = pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()) });
  const pages: string[] = [];
  try {
    const pdf = await task.promise;
    for (let number = 1; number <= Math.min(pdf.numPages, PDF_PAGE_LIMIT); number += 1) {
      const page = await pdf.getPage(number);
      // About 180 dpi across an A4 page: sharp on paper without a heavy page.
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1480 / base.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: '#ffffff' }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Page could not be drawn');
      const pageUrl = URL.createObjectURL(blob);
      objectUrls.push(pageUrl);
      pages.push(pageUrl);
      page.cleanup();
    }
  } finally {
    // Ends the document's worker too.
    await task.destroy();
  }
  return pages;
}

function waitForImage(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = src;
  });
}

async function prepare(current: Application): Promise<void> {
  preparing.value = true;
  const order = DOCUMENTS[current.level].map((requirement) => requirement.kind);
  const sent = [...current.documents].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  attachments.value = await Promise.all(
    sent.map(async (item: StoredDocument): Promise<Attachment> => {
      const title = DOCUMENTS[current.level].find((requirement) => requirement.kind === item.kind)?.label ?? item.kind;
      const url = documentPath(current.id, item.kind);
      try {
        if (item.type === 'application/pdf') return { key: item.kind, title, pages: await drawPdf(url), failed: false };
        return { key: item.kind, title, pages: [url], failed: !(await waitForImage(url)) };
      } catch {
        return { key: item.kind, title, pages: [], failed: true };
      }
    }),
  );
  preparing.value = false;
}

async function load(): Promise<void> {
  const result = await ppdbClient.get(props.id);
  if (!result.ok) {
    loadError.value = ppdbRefusalText(result);
    return;
  }
  application.value = result.data.application;
  document.title = `${result.data.application.code} ${result.data.application.student.name} | Cetak`;
  await prepare(result.data.application);
}
watch(() => props.id, () => void load(), { immediate: true });
onBeforeUnmount(() => objectUrls.forEach((url) => URL.revokeObjectURL(url)));

const sections = computed(() => (application.value ? applicationSections(application.value).filter((section) => section.title !== 'Pendaftaran') : []));
const registration = computed(() => (application.value ? applicationSections(application.value).find((section) => section.title === 'Pendaftaran')?.rows ?? [] : []));
const season = computed(() => {
  const year = /-(\d{4})-/.exec(application.value?.code ?? '')?.[1];
  return year ? `${year}/${Number(year) + 1}` : '';
});
const longDate = (millis: number) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(millis);
const registeredAt = computed(() =>
  application.value ? `${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(application.value.createdAt)} WIB` : '',
);
const photo = computed(() => (application.value?.documents.some((item) => item.kind === 'foto' && item.type === 'image/jpeg') ? documentPath(application.value.id, 'foto') : null));
const checklist = computed(() =>
  application.value
    ? DOCUMENTS[application.value.level].map((requirement) => ({
        ...requirement,
        sent: application.value!.documents.some((item) => item.kind === requirement.kind),
      }))
    : [],
);
const attachmentPages = computed(() => attachments.value.flatMap((item, index) => (item.failed ? [] : item.pages.map((src, page) => ({ key: `${item.key}-${page}`, src, label: `Lampiran ${index + 1}`, title: item.title, page: page + 1, of: item.pages.length })))));
const failed = computed(() => attachments.value.filter((item) => item.failed));
const pdfCut = computed(() => application.value?.documents.some((item) => item.type === 'application/pdf') ?? false);

const print = () => window.print();
</script>

<template>
  <div class="pr">
    <div class="pr-bar">
      <RouterLink :to="{ name: 'ppdb-applicant', params: { id } }" class="pr-back"><ArrowLeft :size="18" aria-hidden="true" />Kembali ke data pendaftar</RouterLink>
      <div class="pr-bar-end">
        <span v-if="application && preparing" class="pr-wait"><ImSpinner :size="18" />Menyiapkan lampiran…</span>
        <span v-else-if="application" class="pr-hint">Kertas A4, tegak. Matikan "Header dan footer" di pengaturan cetak.</span>
        <ImButton :disabled="!application || preparing" @click="print"><Printer :size="18" />Cetak</ImButton>
      </div>
    </div>

    <ImEmpty v-if="loadError" title="Tidak bisa dibuka" :text="loadError" class="pr-empty">
      <ImButton variant="outline" :to="{ name: 'ppdb' }">Kembali ke daftar</ImButton>
    </ImEmpty>
    <div v-else-if="!application" class="pr-empty"><ImSpinner /></div>

    <template v-else>
      <p v-if="failed.length" class="pr-warn">Tidak ikut tercetak karena filenya tidak bisa dibuka: {{ failed.map((item) => item.title).join(', ') }}.</p>

      <article class="pr-sheet pr-bio" :class="`pr--${application.level}`">
        <header class="pr-head">
          <img :src="LOGO[application.level]" alt="" class="pr-logo" />
          <div class="pr-org">
            <span>Yayasan Pendidikan Islam Terpadu Insan Mulia</span>
            <b>{{ LEVEL_NAME[application.level] }}</b>
            <span>Bululawang, Kabupaten Malang</span>
          </div>
          <div class="pr-code">
            <span>Nomor pendaftaran</span>
            <b>{{ application.code }}</b>
          </div>
        </header>

        <div class="pr-title">
          <div>
            <h1>Formulir Pendaftaran Peserta Didik Baru</h1>
            <p>Tahun ajaran {{ season || '–' }} · didaftarkan online {{ registeredAt }} · status: {{ STATUS_LABEL[application.status] }}</p>
          </div>
        </div>

        <div class="pr-top">
          <dl class="pr-rows pr-rows--reg">
            <div v-for="[label, value] in registration" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
          </dl>
          <figure class="pr-photo">
            <img v-if="photo" :src="photo" alt="Foto anak" />
            <figcaption v-else>Pas foto<br />3 × 4</figcaption>
          </figure>
        </div>

        <section v-for="section in sections" :key="section.title" class="pr-section">
          <h2>{{ section.title }}</h2>
          <dl class="pr-rows">
            <div v-for="[label, value] in section.rows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
          </dl>
        </section>

        <section class="pr-section">
          <h2>Berkas</h2>
          <ul class="pr-checks">
            <li v-for="item in checklist" :key="item.kind" :class="{ 'is-missing': !item.sent }">
              <span class="pr-box" aria-hidden="true">{{ item.sent ? '✓' : '' }}</span>
              {{ item.label }}<small v-if="!item.sent">{{ item.required ? ' · belum ada' : ' · menyusul' }}</small>
            </li>
          </ul>
        </section>

        <section v-if="application.note" class="pr-section">
          <h2>Catatan panitia</h2>
          <p class="pr-note">{{ application.note }}</p>
        </section>

        <footer class="pr-sign">
          <div>
            <span>Bululawang, {{ longDate(Date.now()) }}</span>
            <span>Orang tua / wali,</span>
            <i />
            <span class="pr-sign-name">{{ application.father.name || application.mother.name || application.guardian.name || '(.................................)' }}</span>
          </div>
          <div>
            <span>&nbsp;</span>
            <span>Panitia PPDB,</span>
            <i />
            <span class="pr-sign-name">(.................................)</span>
          </div>
        </footer>
      </article>

      <article v-for="page in attachmentPages" :key="page.key" class="pr-sheet pr-attach">
        <header class="pr-attach-head">
          <b>{{ page.label }} · {{ page.title }}<template v-if="page.of > 1"> · halaman {{ page.page }} dari {{ page.of }}</template></b>
          <span>{{ application.code }} · {{ application.student.name }}</span>
        </header>
        <img :src="page.src" :alt="page.title" class="pr-attach-img" />
      </article>
      <p v-if="pdfCut && !preparing" class="pr-foot">PDF yang lebih dari {{ PDF_PAGE_LIMIT }} halaman hanya tercetak {{ PDF_PAGE_LIMIT }} halaman pertamanya; sisanya buka dari halaman data pendaftar.</p>
    </template>
  </div>
</template>

<style scoped>
.pr { min-height: 100vh; padding: 0 16px 48px; background: #e9e4ea; color: #1d1320; font-family: var(--im-text, 'Nunito Variable', sans-serif); }
.pr-bar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 0 -16px 24px; padding: 12px 20px; border-bottom: 1px solid var(--im-line); background: #fff; }
.pr-back { display: inline-flex; align-items: center; gap: 8px; color: var(--im-ink); font-size: 14.5px; font-weight: 700; }
.pr-bar-end { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.pr-wait, .pr-hint { display: inline-flex; align-items: center; gap: 8px; color: var(--im-mute); font-size: 13.5px; font-weight: 600; }
.pr-empty { display: grid; place-items: center; padding: 80px 0; }
.pr-warn, .pr-foot { max-width: 210mm; margin: 0 auto 16px; padding: 12px 16px; border-radius: 12px; background: #fff; color: var(--im-red); font-size: 14px; font-weight: 700; }
.pr-foot { margin-top: 16px; color: var(--im-ink-2); }

/* One A4 page on screen; on paper the printer's own page. */
.pr-sheet { box-sizing: border-box; width: 210mm; min-height: 297mm; margin: 0 auto 20px; padding: 14mm 15mm; background: #fff; box-shadow: 0 2px 14px rgba(42, 21, 48, .14); font-size: 9.6pt; line-height: 1.35; }

.pr-head { display: flex; align-items: center; gap: 4mm; padding-bottom: 3.5mm; border-bottom: 1.2pt solid #1d1320; }
.pr-logo { width: 17mm; height: 17mm; object-fit: contain; }
.pr-org { display: grid; flex: 1; gap: .4mm; }
.pr-org span { font-size: 8.6pt; font-weight: 700; letter-spacing: .02em; }
.pr-org b { font-family: var(--im-display, 'Baloo 2 Variable', sans-serif); font-size: 16pt; font-weight: 800; line-height: 1.05; }
.pr-code { display: grid; padding: 2.2mm 3.5mm; border: 1pt solid #1d1320; border-radius: 2mm; text-align: right; }
.pr-code span { font-size: 7.4pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.pr-code b { font-size: 12.5pt; font-weight: 800; letter-spacing: .02em; }

.pr-title { margin-top: 4.5mm; }
.pr-title h1 { margin: 0; font-family: var(--im-display, 'Baloo 2 Variable', sans-serif); font-size: 14pt; font-weight: 800; line-height: 1.1; }
.pr-title p { margin: 1mm 0 0; color: #4a3a4f; font-size: 8.8pt; }

.pr-top { display: grid; grid-template-columns: minmax(0, 1fr) 30mm; align-items: start; gap: 6mm; margin-top: 4mm; }
.pr-photo { display: grid; width: 30mm; height: 40mm; margin: 0; place-items: center; overflow: hidden; border: .8pt solid #1d1320; }
.pr-photo img { width: 100%; height: 100%; object-fit: cover; }
.pr-photo figcaption { color: #7a6b7f; font-size: 8pt; text-align: center; }

.pr-section { margin-top: 4mm; break-inside: avoid; }
.pr-section h2 { margin: 0 0 1.2mm; padding: 1mm 2.4mm; background: #1d1320; color: #fff; font-size: 9pt; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
.pr-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 6mm; margin: 0; }
.pr-rows--reg { grid-template-columns: minmax(0, 1fr); }
.pr-rows div { display: grid; grid-template-columns: 38mm minmax(0, 1fr); gap: 2mm; padding: 1.15mm 0; border-bottom: .5pt solid #d9d0dc; break-inside: avoid; }
.pr-rows dt { color: #5b4a60; }
.pr-rows dd { margin: 0; font-weight: 700; overflow-wrap: anywhere; white-space: pre-line; }
.pr-checks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.4mm 6mm; margin: 1.6mm 0 0; padding: 0; list-style: none; }
.pr-checks li { display: flex; align-items: center; gap: 2mm; font-weight: 700; }
.pr-checks .is-missing { color: #5b4a60; font-weight: 600; }
.pr-checks small { font-size: 8.4pt; }
.pr-box { display: inline-grid; width: 3.6mm; height: 3.6mm; flex: none; place-items: center; border: .8pt solid #1d1320; font-size: 8pt; line-height: 1; }
.pr-note { margin: 1.6mm 0 0; white-space: pre-line; }

.pr-sign { display: grid; grid-template-columns: 1fr 1fr; gap: 20mm; margin-top: 8mm; break-inside: avoid; }
.pr-sign div { display: grid; justify-items: center; gap: 1mm; text-align: center; }
.pr-sign i { display: block; height: 18mm; }
.pr-sign-name { font-weight: 700; }

.pr-attach { display: flex; flex-direction: column; }
.pr-attach-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6mm; padding-bottom: 2.5mm; border-bottom: .8pt solid #1d1320; }
.pr-attach-head b { font-size: 10.5pt; font-weight: 800; }
.pr-attach-head span { color: #5b4a60; font-size: 8.8pt; }
.pr-attach-img { display: block; width: 100%; max-height: 258mm; flex: 1; margin-top: 4mm; object-fit: contain; object-position: top center; }

/* The printer's margins frame every page, so a biodata running onto a second sheet keeps its edges. */
@page { size: A4 portrait; margin: 12mm 14mm; }
@media print {
  .pr { min-height: 0; padding: 0; background: #fff; }
  .pr-bar, .pr-warn, .pr-foot { display: none; }
  .pr-sheet { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; break-after: page; }
  .pr-sheet:last-of-type { break-after: auto; }
  .pr-attach { height: 272mm; overflow: hidden; }
  .pr-attach-img { max-height: 260mm; }
  .pr-section h2 { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}
@media screen and (max-width: 860px) {
  .pr-sheet { width: 100%; min-height: 0; padding: 18px 16px; }
  .pr-rows, .pr-checks { grid-template-columns: minmax(0, 1fr); }
  /* A phone shows the sheet's content, not its A4 layout: the number under the letterhead, the photo above the rows. */
  .pr-head { flex-wrap: wrap; }
  .pr-logo { width: 14mm; height: 14mm; }
  .pr-org { flex: 1 1 0; min-width: 0; }
  .pr-code { flex: 1 1 100%; text-align: left; }
  .pr-top { grid-template-columns: minmax(0, 1fr); }
  .pr-photo { grid-row: 1; width: 24mm; height: 32mm; }
  .pr-rows div { grid-template-columns: 32mm minmax(0, 1fr); }
  .pr-sign { gap: 8mm; }
  .pr-hint { display: none; }
}
</style>
