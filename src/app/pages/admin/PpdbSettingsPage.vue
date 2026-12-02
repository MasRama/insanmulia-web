<script setup lang="ts">
import { ExternalLink, MessageCircle, Plus, X } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, reactive, ref, toRaw } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { documentModes, emptyPpdbSettings, freeRegistration, LEVEL_NAME, LEVELS, ppdbRefusalText, rupiah, waveAsksTransfer, type Level, type PpdbSettings, type PpdbSettingsRecord, type Wave } from '../../../features/ppdb/web';
import { ImButton, ImCard, ImCopy, ImDialog, ImField, ImNotice, ImPage, ImSpinner, ImSwitch, dateTimeShort, showToast } from '../../../shared/ui';
import { mergeStale } from '../../account';
import { ppdbClient } from '../../cms';
import { portalRoute } from '../../content-admin';
import PpdbDocumentsCard from './PpdbDocumentsCard.vue';

/**
 * The PPDB announcement and form, school by school: whether the form takes
 * registrations, the waves and their fees, how to register online and in
 * person, which documents the form asks for, what to bring, who to ask,
 * and what a family reads once registered. The academic year is shared.
 */
const record = ref<PpdbSettingsRecord | null>(null);
const draft = reactive<PpdbSettings>(emptyPpdbSettings());
const opened = ref<PpdbSettings>(emptyPpdbSettings());
const loading = ref(true);
const loadError = ref<string | null>(null);
const errors = ref<Record<string, string[]>>();
const saving = ref(false);
const level = ref<Level>('paud');
const current = computed(() => draft.levels[level.value]);

// The links the committee sends on WhatsApp: one per school, to its announcement or straight to its form.
const SCHOOL = { paud: 'PAUD Insan Mulia', sd: 'SDIT Insan Mulia' } as const;
const shareLinks = computed(() => {
  const origin = window.location.origin;
  const school = SCHOOL[level.value];
  const year = draft.academicYear ? ` tahun ajaran ${draft.academicYear}` : '';
  return [
    { key: 'ppdb', label: 'Pengumuman dan tombol daftar', hint: 'Biaya, jadwal, dan syarat, lalu tombol menuju formulir.', url: `${origin}/ppdb/${level.value}`, text: `Pendaftaran ${school}${year} sudah dibuka. Info biaya, jadwal, dan formulir online:` },
    { key: 'form', label: 'Langsung ke formulir', hint: 'Untuk orang tua yang sudah tahu biayanya dan siap mendaftar.', url: `${origin}/ppdb/${level.value}/daftar`, text: `Formulir pendaftaran online ${school}${year}:` },
  ];
});
const whatsappShare = (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;

function fill(settings: PpdbSettings): void {
  Object.assign(draft, structuredClone(settings));
  opened.value = structuredClone(settings);
}

async function load(): Promise<void> {
  loading.value = true;
  const result = await ppdbClient.settings();
  loading.value = false;
  if (!result.ok) {
    loadError.value = ppdbRefusalText(result);
    return;
  }
  loadError.value = null;
  record.value = result.data.record;
  fill(result.data.record.settings);
}
void load();

const dirty = computed(() => JSON.stringify(draft) !== JSON.stringify(opened.value));
const error = (key: string) => errors.value?.[`settings.${key}`]?.[0];
const own = (key: string) => error(`levels.${level.value}.${key}`);
const levelHasErrors = (option: Level) => Object.keys(errors.value ?? {}).some((key) => key.startsWith(`settings.levels.${option}.`));

// A link typed without its scheme ("chat.whatsapp.com/…") gets https://; anything else is left for the server to check.
const withScheme = (value: string) => {
  const link = value.trim();
  return link === '' || /^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`;
};
const cleanLines = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean);

// Steps and requirements are typed one per line.
type ListKey = 'online' | 'offline' | 'requirements';
const linesOf = (key: ListKey) => current.value[key].join('\n');
const setLines = (key: ListKey, value: string) => (current.value[key] = value.split('\n'));

// Amounts are typed as plain digits; dots and "Rp" are ignored.
const amountText = (amount: number) => (amount ? String(amount) : '');
const toAmount = (value: string) => Number(value.replace(/\D/g, '').slice(0, 9)) || 0;

function addWave(): void {
  const waves = current.value.waves;
  if (waves.length >= 6) return;
  // A new wave starts with the previous wave's fee names, the usual case.
  const fees = (waves.at(-1)?.fees ?? []).map((fee) => ({ label: fee.label, amount: fee.amount }));
  waves.push({ name: `Gelombang ${waves.length + 1}`, start: '', end: '', fees });
}
// The transfer proof per wave: on unless registration is free, until the committee flips it.
const asksTransfer = computed(() => documentModes(level.value, current.value.documents).transfer !== 'off');
function transferHint(wave: Wave): string {
  if (waveAsksTransfer(wave)) return 'Orang tua mengunggah bukti transfer saat mendaftar di gelombang ini.';
  return wave.transferProof === undefined && freeRegistration(wave) ? 'Mati karena biaya pendaftarannya gratis.' : 'Orang tua tidak perlu mengunggah bukti transfer di gelombang ini.';
}

function addFee(index: number): void {
  const fees = current.value.waves[index]!.fees;
  if (fees.length < 10) fees.push({ label: '', amount: 0 });
}
function addContact(): void {
  if (current.value.contacts.length < 5) current.value.contacts.push({ name: '', phone: '' });
}

async function save(): Promise<void> {
  if (!record.value || saving.value) return;
  saving.value = true;
  // The plain values under the form's proxy: the browser cannot clone a reactive object.
  const settings = structuredClone(toRaw(draft)) as PpdbSettings;
  for (const option of LEVELS) {
    const item = settings.levels[option];
    item.groupLink = withScheme(item.groupLink);
    item.online = cleanLines(item.online);
    item.offline = cleanLines(item.offline);
    item.requirements = cleanLines(item.requirements);
  }
  const result = await ppdbClient.saveSettings(settings, record.value.revision);
  saving.value = false;
  if (result.ok) {
    errors.value = undefined;
    record.value = result.data.record;
    fill(result.data.record.settings);
    showToast('Pengaturan PPDB tersimpan dan tampil di situs', 'good');
    return;
  }
  if (result.code === 'VALIDATION_ERROR') {
    errors.value = result.errors;
    const bad = LEVELS.find(levelHasErrors);
    if (bad && !levelHasErrors(level.value)) level.value = bad;
    showToast(ppdbRefusalText(result), 'bad');
    return;
  }
  if (result.code === 'STALE_REVISION' && result.current) {
    const latest = result.current as PpdbSettingsRecord;
    const merged = mergeStale(opened.value, settings, latest.settings);
    record.value = latest;
    opened.value = structuredClone(latest.settings);
    Object.assign(draft, merged);
    showToast('Pengaturan ini baru diubah orang lain. Perubahan Anda dipertahankan; periksa lalu simpan lagi.', 'warn');
    return;
  }
  showToast(ppdbRefusalText(result), 'bad');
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
  <ImPage title="Pengaturan PPDB" description="Pengumuman, biaya per gelombang, dan formulir online untuk tiap jenjang." :back="{ label: 'Pendaftar PPDB', to: { name: 'ppdb' } }" narrow>
    <ImNotice v-if="loadError" tone="bad">
      {{ loadError }}
      <ImButton variant="outline" size="sm" @click="load">Coba lagi</ImButton>
    </ImNotice>
    <div v-else-if="loading" class="pp-state"><ImSpinner /></div>
    <form v-else class="pp" novalidate @submit.prevent="save">
      <ImCard title="Tahun ajaran">
        <ImField
          v-model="draft.academicYear"
          label="Tahun ajaran"
          placeholder="2027/2028"
          :error="error('academicYear')"
          :maxlength="20"
          hint="Tampil di pengumuman dan formulir. Nomor pendaftaran dan cek NIK ganda dihitung per tahun ajaran."
        />
      </ImCard>

      <div class="pp-tabs" role="tablist" aria-label="Jenjang">
        <button
          v-for="option in (['paud', 'sd'] as const)"
          :key="option"
          type="button"
          role="tab"
          class="pp-tab"
          :class="{ 'is-on': level === option }"
          :aria-selected="level === option"
          @click="level = option"
        >
          {{ LEVEL_NAME[option] }}
          <span class="pp-tab-state" :class="{ 'is-open': draft.levels[option].open }">{{ draft.levels[option].open ? 'Dibuka' : 'Ditutup' }}</span>
          <span v-if="levelHasErrors(option)" class="pp-tab-bad" aria-label="Ada isian yang salah">!</span>
        </button>
      </div>

      <ImCard title="Link untuk dibagikan" :description="`Kirim ke grup WhatsApp wali murid. Link ini khusus ${LEVEL_NAME[level]} dan tetap sama setiap tahun.`">
        <ul class="pp-share">
          <li v-for="link in shareLinks" :key="link.key">
            <div class="pp-share-text">
              <b>{{ link.label }}</b>
              <span>{{ link.hint }}</span>
              <a :href="link.url" target="_blank" rel="noopener" class="pp-share-url">{{ link.url }}</a>
            </div>
            <div class="pp-share-actions">
              <ImCopy :text="link.url" label="Salin link" />
              <a :href="whatsappShare(link.text, link.url)" target="_blank" rel="noopener noreferrer" class="pp-share-wa"><MessageCircle :size="15" aria-hidden="true" />Kirim lewat WhatsApp</a>
            </div>
          </li>
        </ul>
      </ImCard>

      <ImCard title="Formulir online">
        <div class="pp-stack">
          <div class="pp-open">
            <div>
              <b>{{ current.open ? 'Formulir dibuka' : 'Formulir ditutup' }}</b>
              <p class="pp-help">
                {{ current.open ? 'Orang tua bisa mendaftar online.' : 'Pengumuman tetap tampil, tetapi formulirnya menyatakan pendaftaran ditutup.' }}
                <a class="pp-link" :href="`/ppdb/${level}`" target="_blank" rel="noopener">Lihat pengumuman <ExternalLink :size="14" aria-hidden="true" /></a>
              </p>
            </div>
            <ImSwitch v-model="current.open" :label="`Formulir ${LEVEL_NAME[level]} menerima pendaftaran`" />
          </div>
          <ImField v-model="current.intro" label="Pembuka pengumuman" multiline :rows="3" :maxlength="600" :error="own('intro')" hint="Paragraf di bagian atas halaman PPDB." />
        </div>
      </ImCard>

      <ImCard title="Gelombang dan biaya" description="Gelombang yang sedang berjalan ditandai otomatis di situs menurut tanggalnya. Biaya 0 tampil sebagai Gratis.">
        <div class="pp-waves">
          <fieldset v-for="(wave, index) in current.waves" :key="index" class="pp-wave">
            <legend class="im-visually-hidden">{{ wave.name || `Gelombang ${index + 1}` }}</legend>
            <div class="pp-wave-head">
              <ImField v-model="wave.name" label="Nama" :maxlength="60" :error="own(`waves.${index}.name`)" />
              <ImField v-model="wave.start" label="Mulai" type="date" :error="own(`waves.${index}.start`)" />
              <ImField v-model="wave.end" label="Selesai" type="date" :error="own(`waves.${index}.end`)" hint="Kosongkan bila tidak ditentukan." />
              <button type="button" class="pp-remove" :aria-label="`Hapus ${wave.name || 'gelombang'}`" @click="current.waves.splice(index, 1)"><X :size="18" /></button>
            </div>
            <div v-for="(fee, feeIndex) in wave.fees" :key="feeIndex" class="pp-fee">
              <ImField v-model="fee.label" :label="`Biaya ${feeIndex + 1}`" placeholder="Infaq pengembangan sekolah" :maxlength="80" :error="own(`waves.${index}.fees.${feeIndex}.label`)" />
              <ImField
                :model-value="amountText(fee.amount)"
                label="Jumlah (Rp)"
                inputmode="numeric"
                placeholder="0"
                :hint="fee.amount ? rupiah(fee.amount) : 'Gratis'"
                :error="own(`waves.${index}.fees.${feeIndex}.amount`)"
                @update:model-value="fee.amount = toAmount($event)"
              />
              <button type="button" class="pp-remove" :aria-label="`Hapus biaya ${feeIndex + 1}`" @click="wave.fees.splice(feeIndex, 1)"><X :size="18" /></button>
            </div>
            <ImButton v-if="wave.fees.length < 10" variant="outline" size="sm" @click="addFee(index)"><Plus :size="16" />Tambah biaya</ImButton>
            <div v-if="asksTransfer" class="pp-proof">
              <div>
                <b>Minta bukti transfer</b>
                <p class="pp-help">{{ transferHint(wave) }}</p>
              </div>
              <ImSwitch :model-value="waveAsksTransfer(wave)" :label="`Minta bukti transfer di ${wave.name || `gelombang ${index + 1}`}`" @update:model-value="wave.transferProof = $event" />
            </div>
          </fieldset>
          <ImButton v-if="current.waves.length < 6" variant="outline" size="sm" @click="addWave"><Plus :size="16" />Tambah gelombang</ImButton>
        </div>
      </ImCard>

      <PpdbDocumentsCard v-model="current.documents" :level="level" />

      <ImCard title="Cara mendaftar" description="Satu langkah per baris; nomornya dibuat otomatis.">
        <div class="pp-stack">
          <ImField :model-value="linesOf('online')" label="Daftar online" multiline :rows="4" :error="own('online')" @update:model-value="setLines('online', $event)" />
          <div class="pp-pay">
            <ImField v-model="current.payment.bank" label="Bank" placeholder="BRI" :maxlength="60" :error="own('payment.bank')" />
            <ImField v-model="current.payment.number" label="Nomor rekening" inputmode="numeric" :maxlength="40" :error="own('payment.number')" />
            <ImField v-model="current.payment.holder" label="Atas nama" :maxlength="120" :error="own('payment.holder')" />
          </div>
          <ImField :model-value="linesOf('offline')" label="Datang langsung" multiline :rows="4" :error="own('offline')" @update:model-value="setLines('offline', $event)" />
          <ImField :model-value="linesOf('requirements')" label="Berkas yang dibawa" multiline :rows="3" :error="own('requirements')" @update:model-value="setLines('requirements', $event)" />
          <ImField v-model="current.hours" label="Waktu pelayanan" placeholder="Senin–Sabtu, 08.00–12.30 WIB" :maxlength="160" :error="own('hours')" />
        </div>
      </ImCard>

      <ImCard title="Narahubung" description="Nomor WhatsApp panitia. Yang pertama menerima konfirmasi setelah orang tua mendaftar.">
        <div class="pp-stack">
          <div v-for="(contact, index) in current.contacts" :key="index" class="pp-contact">
            <ImField v-model="contact.name" label="Nama" :maxlength="80" :error="own(`contacts.${index}.name`)" />
            <ImField v-model="contact.phone" label="Nomor WhatsApp" type="tel" inputmode="tel" placeholder="081234567890" :error="own(`contacts.${index}.phone`)" />
            <button type="button" class="pp-remove" :aria-label="`Hapus narahubung ${index + 1}`" @click="current.contacts.splice(index, 1)"><X :size="18" /></button>
          </div>
          <ImButton v-if="current.contacts.length < 5" variant="outline" size="sm" class="pp-fit" @click="addContact"><Plus :size="16" />Tambah narahubung</ImButton>
        </div>
      </ImCard>

      <ImCard title="Setelah mendaftar" description="Yang dibaca orang tua di layar sukses, di bawah nomor pendaftarannya.">
        <div class="pp-stack">
          <ImField v-model="current.nextSteps" label="Pesan dari panitia" multiline :rows="5" :maxlength="2000" :error="own('nextSteps')" hint="Misalnya jadwal observasi anak. Baris baru tetap jadi baris baru." />
          <ImField v-model="current.groupLink" label="Tautan grup WhatsApp wali" inputmode="url" placeholder="chat.whatsapp.com/…" :error="own('groupLink')" hint="Kosongkan bila belum ada." />
        </div>
      </ImCard>

      <p class="pp-words">
        Judul dan kalimat di halaman PPDB serta formulir pendaftaran {{ LEVEL_NAME[level] }} diubah di
        <RouterLink :to="{ name: portalRoute(level).settings }">Pengaturan portal {{ LEVEL_NAME[level] }}</RouterLink>, bagian Teks halaman lain.
      </p>

      <div class="pp-bar">
        <span v-if="record?.updatedAt" class="pp-saved">Disimpan {{ dateTimeShort(record.updatedAt) }}</span>
        <span v-if="dirty" class="pp-dirty">Ada perubahan yang belum disimpan</span>
        <ImButton type="submit" :loading="saving" :disabled="!dirty">Simpan pengaturan</ImButton>
      </div>
    </form>

    <ImDialog :open="leaving !== null" title="Tinggalkan tanpa menyimpan?" size="sm" @close="answerLeave(false)">
      <p class="pp-warning">Perubahan yang belum disimpan akan hilang.</p>
      <template #footer>
        <ImButton variant="outline" @click="answerLeave(false)">Tetap di sini</ImButton>
        <ImButton variant="danger" @click="answerLeave(true)">Tinggalkan</ImButton>
      </template>
    </ImDialog>
  </ImPage>
</template>

<style scoped>
.pp-state { display: grid; place-items: center; padding: 56px 0; }
.pp-words { margin: 0; color: var(--im-mute); font-size: 14px; }
.pp-words a { color: var(--im-plum); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
.pp { display: grid; gap: 18px; }
.pp-stack { display: grid; gap: 16px; }
.pp-fit { justify-self: start; }
.pp-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 6px; border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-card); }
.pp-tab { display: flex; min-height: 48px; align-items: center; justify-content: center; gap: 10px; padding: 0 12px; border-radius: var(--im-radius); color: var(--im-ink-2); font-size: 15px; font-weight: 800; }
.pp-tab.is-on { background: var(--im-plum); color: #fff; }
.pp-tab-state { padding: 3px 8px; border-radius: 7px; background: var(--im-line); color: var(--im-ink-2); font-size: 12px; font-weight: 800; }
.pp-tab-state.is-open { background: var(--im-lime); color: var(--im-ink); }
.pp-tab-bad { display: grid; width: 20px; height: 20px; place-items: center; border-radius: 50%; background: var(--im-red); color: #fff; font-size: 12px; }
.pp-share { display: grid; margin: 0; padding: 0; list-style: none; }
.pp-share li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 20px; padding: 16px 0; border-top: 1px solid var(--im-line); }
.pp-share li:first-child { padding-top: 0; border-top: 0; }
.pp-share li:last-child { padding-bottom: 0; }
.pp-share-text { display: grid; min-width: 0; flex: 1 1 280px; gap: 3px; }
.pp-share-text b { font-size: 15.5px; font-weight: 800; }
.pp-share-text span { color: var(--im-mute); font-size: 13.5px; }
.pp-share-url { margin-top: 4px; color: var(--im-plum); font-size: 14.5px; font-weight: 700; overflow-wrap: anywhere; text-decoration: underline; text-underline-offset: 3px; }
.pp-share-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.pp-share-wa { display: inline-flex; min-height: 44px; align-items: center; gap: 8px; padding: 0 16px; border-radius: var(--im-radius); background: var(--im-plum); color: #fff; font-size: 14.5px; font-weight: 800; }
.pp-share-wa:hover { background: var(--im-ink); }
.pp-open { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--im-line); }
.pp-open b { font-size: 15.5px; font-weight: 800; }
.pp-help { margin: 4px 0 0; color: var(--im-ink-2); font-size: 14px; }
.pp-link { display: inline-flex; align-items: center; gap: 4px; margin-left: 4px; color: var(--im-plum); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
.pp-waves { display: grid; gap: 16px; justify-items: start; }
.pp-wave { display: grid; width: 100%; gap: 12px; margin: 0; padding: 18px; border: 1px solid var(--im-line); border-radius: var(--im-radius-l); background: var(--im-paper); }
.pp-wave > .im-button { justify-self: start; }
.pp-proof { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding-top: 12px; border-top: 1px solid var(--im-line); }
.pp-proof b { font-size: 14.5px; font-weight: 800; }
.pp-wave-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto; gap: 10px; align-items: start; padding-bottom: 12px; border-bottom: 1px solid var(--im-line); }
.pp-fee { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto; gap: 10px; align-items: start; }
.pp-pay { display: grid; grid-template-columns: minmax(0, .7fr) minmax(0, 1fr) minmax(0, 1.3fr); gap: 10px; }
.pp-contact { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; gap: 10px; align-items: start; }
.pp-remove { display: grid; width: 44px; height: 48px; margin-top: 26px; place-items: center; border-radius: 12px; color: var(--im-mute); }
.pp-remove:hover { background: var(--im-red-soft); color: var(--im-red); }
.pp-bar {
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
.pp-saved { margin-right: auto; color: var(--im-mute); font-size: 13px; }
.pp-dirty { color: var(--im-ink-2); font-size: 13.5px; font-weight: 700; }
.pp-warning { margin: 0; color: var(--im-ink-2); }
@media (max-width: 719px) {
  .pp-saved, .pp-dirty { display: none; }
  .pp-tabs { grid-template-columns: minmax(0, 1fr); }
  .pp-wave-head { grid-template-columns: minmax(0, 1fr) auto; }
  .pp-wave-head > :nth-child(2), .pp-wave-head > :nth-child(3) { grid-column: 1; }
  .pp-wave-head > .pp-remove { grid-row: 1; grid-column: 2; }
  .pp-pay { grid-template-columns: minmax(0, 1fr); }
  .pp-contact { grid-template-columns: minmax(0, 1fr) auto; }
  .pp-contact > :nth-child(2) { grid-column: 1; }
  .pp-contact > .pp-remove { grid-row: 1; grid-column: 2; }
}
</style>
