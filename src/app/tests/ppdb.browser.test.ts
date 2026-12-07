/// <reference lib="dom" />
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { createApp, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.vue';
import router from '../router';
import { app as serverApp } from '../server';
import { useAuthSession } from '../../features/auth/web';
import { emptyPpdbSettings, type PpdbSettings } from '../../features/ppdb/web';
import { getDatabase, seed } from '../../shared/database';
import { closeEventStreams } from '../../shared/realtime';
import { csrfHeaders, issueCsrf, mergeResponseCookies } from '../../shared/security/tests/helpers';
import { dismissToast, toasts } from '../../shared/ui/toast';
import { grantRole, signUp, type Persona } from './personas';

/**
 * A family registering on the public PPDB page and the committee picking it
 * up in the admin, against the real server. Every name and number here is
 * made up for the test.
 */
let container: HTMLDivElement;
let application: { unmount(): void } | undefined;
let tabCookie = '';
let pending: Set<Promise<unknown>>;
let committee: Persona;

const REAL_NOW = Date.now.bind(Date);

function track<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise);
  void promise.finally(() => pending.delete(promise)).catch(() => undefined);
  return promise;
}

// jsdom lays nothing out, so it has no scrolling; the form scrolls to errors and to the receipt.
Element.prototype.scrollIntoView ??= () => undefined;
// Nor does it make object URLs, which the form uses to preview a picked photo.
URL.createObjectURL ??= () => 'blob:preview';
URL.revokeObjectURL ??= () => undefined;

class QuietEventSource extends EventTarget {
  readyState = 0;
  close(): void {
    this.readyState = 2;
  }
}

// One browser tab: its cookies, every request answered by the real app.
function installTabFetch(): void {
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    track(
      (async () => {
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://nara.test');
        const headers = new Headers(init?.headers);
        if (tabCookie) headers.set('Cookie', tabCookie);
        const response = await serverApp.request(url.pathname + url.search, { method: init?.method ?? 'GET', headers, body: init?.body });
        tabCookie = mergeResponseCookies(tabCookie, response);
        for (const pair of tabCookie.split('; ')) if (pair.startsWith('csrf_token=')) document.cookie = `${pair}; path=/`;
        return response;
      })(),
    ),
  );
}

async function settle(): Promise<void> {
  for (let round = 0; round < 14; round += 1) {
    if (pending.size > 0) await Promise.allSettled([...pending]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await nextTick();
  }
}

async function until(condition: () => boolean): Promise<void> {
  for (let round = 0; round < 200 && !condition(); round += 1) await new Promise((resolve) => setTimeout(resolve, 10));
  await settle();
}

async function openTab(cookie: string, path: string): Promise<void> {
  tabCookie = cookie;
  await useAuthSession().refresh();
  await router.push(path);
  await router.isReady();
  const mounted = createApp(App).use(router);
  mounted.mount(container);
  application = mounted;
  await settle();
}

async function configure(change: (settings: PpdbSettings) => void): Promise<void> {
  const settings = emptyPpdbSettings();
  change(settings);
  const csrf = await issueCsrf(serverApp, committee.cookie);
  const response = await serverApp.request('/api/ppdb/settings', {
    method: 'PUT',
    headers: csrfHeaders(csrf, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ settings, revision: 0 }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
}

const text = () => container.textContent ?? '';
const byId = <T extends HTMLElement>(id: string) => {
  const element = container.querySelector<T>(`#${id}`);
  if (!element) throw new Error(`No element #${id}`);
  return element;
};
function type(id: string, value: string): void {
  const input = byId<HTMLInputElement | HTMLTextAreaElement>(id);
  input.value = value;
  input.dispatchEvent(new Event('input'));
}
function choose(id: string, value: string): void {
  const select = byId<HTMLSelectElement>(id);
  select.value = value;
  select.dispatchEvent(new Event('change'));
}
function pick(group: string, value: string): void {
  byId(group).querySelector<HTMLInputElement>(`input[value="${value}"]`)!.click();
}
/** Picks a file in one of the form's document slots, as the phone's file chooser would. */
async function upload(kind: string, file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])], `${kind}.pdf`, { type: 'application/pdf' })): Promise<void> {
  const input = container.querySelector<HTMLInputElement>(`#pf-documents-${kind}`);
  if (!input) throw new Error(`No upload for ${kind}`);
  const slot = input.closest('.pf-doc');
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new Event('change'));
  // Taken (the chooser gives way to the file) or turned away (the slot says why).
  await until(() => container.querySelector(`#pf-documents-${kind}`) === null || slot?.classList.contains('is-bad') === true);
}
async function uploadRequired(level: 'sd' | 'paud'): Promise<void> {
  for (const kind of level === 'sd' ? ['kk', 'ijazah', 'transfer'] : ['kk', 'transfer']) await upload(kind);
}
function submit(): void {
  container.querySelector<HTMLFormElement>('form.pf-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
}
const stepTitle = () => container.querySelector('.pf-steps-now b')?.textContent ?? '';
/** Presses the form's Next (or Send, on the last step) and waits for the step to change. */
async function next(): Promise<void> {
  const before = stepTitle();
  submit();
  await until(() => stepTitle() !== before || text().includes('Pendaftaran terkirim.'));
}

function fillChild(name: string, nik: string): void {
  type('pf-student-name', name);
  pick('pf-student-gender', 'L');
  type('pf-student-birthPlace', 'Malang');
  type('pf-student-birthDate', `${new Date().getFullYear() - 5}-03-14`);
  type('pf-student-nik', nik);
  type('pf-student-familyCard', '3507010101210099');
  type('pf-student-childOrder', '1');
  type('pf-student-siblings', '1');
  pick('pf-student-kip', 'tidak');
}
function fillHome(): void {
  type('pf-address-street', 'Jl. Contoh No. 1');
  type('pf-address-rt', '1');
  type('pf-address-rw', '2');
  type('pf-address-village', 'Bululawang');
  type('pf-address-district', 'Bululawang');
  type('pf-address-postalCode', '65171');
  choose('pf-address-transport', 'Kendaraan pribadi');
  pick('pf-address-distance', 'kurang');
  type('pf-address-travelMinutes', '10');
}
function fillParents(): void {
  for (const [who, name, nik] of [
    ['father', 'Budi Contoh', '3507000000000001'],
    ['mother', 'Siti Contoh', '3507000000000002'],
  ] as const) {
    type(`pf-${who}-name`, name);
    type(`pf-${who}-nik`, nik);
    type(`pf-${who}-birthYear`, '1988');
    choose(`pf-${who}-education`, 'D4/S1');
    choose(`pf-${who}-job`, 'Karyawan swasta');
    choose(`pf-${who}-income`, 'Rp2.000.000 – Rp4.999.999');
  }
}
/** Walks a new family's registration through every step up to the last look. */
async function fillForm(group = 'TK A', level: 'sd' | 'paud' = 'paud'): Promise<void> {
  pick('pf-group', group);
  await next();
  fillChild('Ahmad Contoh', '3507010101210001');
  await next();
  fillHome();
  await next();
  fillParents();
  await next();
  type('pf-contact-phone', '0812 3456 7890');
  await next();
  await uploadRequired(level);
  await next();
}
/** Agrees and sends, with the clock past the form's minimum fill time. */
async function send(offset = 60_000): Promise<void> {
  byId<HTMLInputElement>('pf-agreement').click();
  vi.spyOn(Date, 'now').mockImplementation(() => REAL_NOW() + offset);
  submit();
  await until(() => text().includes('Pendaftaran terkirim.') || container.querySelector('.pf-notice') !== null);
}

beforeEach(async () => {
  seed();
  getDatabase().prepare('DELETE FROM ppdb_applications').run();
  getDatabase().prepare('DELETE FROM ppdb_sequences').run();
  getDatabase().prepare('DELETE FROM ppdb_settings').run();
  container = document.createElement('div');
  document.body.append(container);
  application = undefined;
  tabCookie = '';
  pending = new Set();
  committee = await signUp('Panitia PPDB');
  grantRole(committee.id, 'panitia-ppdb');
  installTabFetch();
  vi.stubGlobal('EventSource', QuietEventSource);
  await useAuthSession().refresh();
  await router.push('/');
  await router.isReady();
});

afterEach(async () => {
  // A registration still being sent (a test that timed out) writes its files first.
  await Promise.allSettled([...pending]);
  // The documents the test families sent: only this test database's registrations, by id.
  for (const { id } of getDatabase().prepare('SELECT id FROM ppdb_applications').all() as { id: string }[]) {
    rmSync(join(process.cwd(), 'storage', 'ppdb', id), { recursive: true, force: true });
  }
  application?.unmount();
  closeEventStreams();
  await settle();
  container.remove();
  for (const layer of document.querySelectorAll('.im-dialog-layer')) layer.remove();
  // Toasts are module state; one left from the previous test would read as this page's text.
  for (const { id } of [...toasts]) dismissToast(id);
  tabCookie = '';
  await useAuthSession().refresh();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PPDB on the public site', () => {
  it('says the form is closed until the committee opens it', async () => {
    await openTab('', '/ppdb/sd');
    await until(() => text().includes('Pendaftaran online belum dibuka.'));
    expect(container.querySelector('.pd-status a[href^="/ppdb/sd/daftar"]')).toBeNull();
    application?.unmount();
    container.replaceChildren();
    await openTab('', '/ppdb/sd/daftar');
    await until(() => text().includes('Pendaftaran online SDIT Insan Mulia sedang ditutup.'));
    expect(container.querySelector('form.pf-form')).toBeNull();
  });

  it('registers a PAUD child step by step and shows the number with what to do next', async () => {
    await configure((settings) => {
      settings.academicYear = '2027/2028';
      settings.levels.paud.open = true;
      settings.levels.paud.payment = { bank: 'BRI', number: '0000 01 000000 50 1', holder: 'Bendahara Contoh' };
      settings.levels.paud.contacts = [{ name: 'Panitia Contoh', phone: '6281200000001' }];
      settings.levels.paud.nextSteps = 'Observasi anak hari Sabtu pukul 08.00.';
      settings.levels.paud.groupLink = 'https://chat.whatsapp.com/ContohGrupPaud';
    });
    // The link the committee shares opens straight onto this school's form: no school to pick.
    await openTab('', '/ppdb/paud/daftar');
    await until(() => container.querySelector('form.pf-form') !== null);
    expect(text()).toContain('Formulir pendaftaran PAUD Insan Mulia.');
    expect(text()).toContain('PPDB tahun ajaran 2027/2028');
    expect(container.querySelector('[role="radiogroup"][aria-label="Jenjang"]')).toBeNull();

    // Next with nothing picked points at what is missing, and stays on the step.
    submit();
    await settle();
    expect(stepTitle()).toBe('Pendaftaran');
    expect(container.querySelector('.pf-notice')?.textContent).toContain('Ada isian yang perlu diperbaiki');
    expect([...container.querySelectorAll('.pf-error')].map((e) => e.textContent)).toEqual(['Pilih kelas atau kelompok']);

    pick('pf-group', 'TK A');
    await next();
    expect(stepTitle()).toBe('Data anak');
    // The F-PD's cross-check: the family card number is not the child's NIK.
    fillChild('Ahmad Contoh', '3507010101210099');
    submit();
    await settle();
    expect(text()).toContain('Nomor KK tertukar dengan NIK; keduanya berbeda');
    type('pf-student-nik', '3507010101210001');
    await next();
    fillHome();
    await next();
    fillParents();
    await next();
    type('pf-contact-phone', '0812 3456 7890');
    await next();

    // The documents: the required ones are asked for, with the account to transfer to beside them.
    expect(stepTitle()).toBe('Berkas');
    expect(container.querySelector('.pf-pay')?.textContent).toContain('0000 01 000000 50 1');
    expect([...container.querySelectorAll('.pf-doc-tag--must')].map((tag) => tag.closest('.pf-doc')?.querySelector('b')?.textContent)).toEqual([
      'Kartu Keluarga',
      'Bukti transfer biaya pendaftaran',
    ]);
    submit();
    await settle();
    expect(stepTitle()).toBe('Berkas');
    expect([...container.querySelectorAll('.pf-error')].map((e) => e.textContent)).toEqual(['Berkas ini wajib diunggah', 'Berkas ini wajib diunggah']);
    // A file that is neither a photo nor a PDF is turned away before it is sent.
    await upload('kk', new File(['halo'], 'kk.txt', { type: 'text/plain' }));
    expect(container.querySelector('.pf-doc.is-bad .pf-error')?.textContent).toBe('Kirim foto (JPG atau PNG) atau file PDF');
    await uploadRequired('paud');
    expect(container.querySelectorAll('.pf-doc.is-set')).toHaveLength(2);
    // With the last red mark fixed, the notice pointing at the marks goes too.
    expect(container.querySelector('.pf-notice')).toBeNull();
    await next();

    expect(stepTitle()).toBe('Kirim');
    expect(container.querySelector('.pf-sum-docs')?.textContent).toContain('Akta kelahiran · belum diunggah');
    expect(container.querySelector('.pf-review')?.textContent).toContain('3507010101210001');
    // Sending without agreeing asks for it, without a request.
    submit();
    await settle();
    expect(byId('pf-agreement').closest('.pf-agree')?.classList.contains('is-bad')).toBe(true);
    expect(getDatabase().prepare('SELECT COUNT(*) AS count FROM ppdb_applications').get()).toEqual({ count: 0 });

    await send();
    expect(text()).toContain('Pendaftaran terkirim.');
    expect(container.querySelector('.pf-code b')?.textContent).toBe('PAUD-2027-0001');
    expect(container.querySelector('.pf-todo')?.textContent).toContain('Berkas dan bukti transfer sudah ikut terkirim.');
    expect(container.querySelector('.pf-next')?.textContent).toContain('Observasi anak hari Sabtu pukul 08.00.');
    const confirm = container.querySelector<HTMLAnchorElement>('.pf-done a[href^="https://wa.me/6281200000001"]');
    expect(new URL(confirm!.href).searchParams.get('text')).toContain('Nomor pendaftaran: PAUD-2027-0001');
    expect(container.querySelector<HTMLAnchorElement>('a[href="https://chat.whatsapp.com/ContohGrupPaud"]')).not.toBeNull();
    const saved = getDatabase().prepare('SELECT level, group_name, nik, phone, status, documents FROM ppdb_applications').get() as Record<string, string>;
    expect({ ...saved, documents: (JSON.parse(saved.documents!) as { kind: string }[]).map((item) => item.kind) }).toEqual({
      level: 'paud',
      group_name: 'TK A',
      nik: '3507010101210001',
      phone: '6281234567890',
      status: 'baru',
      documents: ['kk', 'transfer'],
    });

    // A sibling: the family's part stays, the child's is empty again.
    container.querySelector<HTMLButtonElement>('.pf-again')!.click();
    await until(() => container.querySelector('form.pf-form') !== null);
    expect(stepTitle()).toBe('Pendaftaran');
    pick('pf-group', 'KB');
    await next();
    expect(byId<HTMLInputElement>('pf-student-name').value).toBe('');
    fillChild('Fatimah Contoh', '3507010101210003');
    await next();
    expect(byId<HTMLInputElement>('pf-address-street').value).toBe('Jl. Contoh No. 1');
    await next();
    expect(byId<HTMLInputElement>('pf-father-name').value).toBe('Budi Contoh');
    await next();
    await next();
    // Each child sends its own documents.
    expect(container.querySelectorAll('.pf-doc.is-set')).toHaveLength(0);
    await uploadRequired('paud');
    await next();
    await send(120_000);
    expect(container.querySelector('.pf-code b')?.textContent).toBe('PAUD-2027-0002');
  });

  it('asks for the documents the committee chose, and no transfer proof in a free wave', async () => {
    await configure((settings) => {
      settings.levels.paud.open = true;
      settings.levels.paud.payment = { bank: 'BRI', number: '0000 0000 0000', holder: 'Yayasan Contoh' };
      settings.levels.paud.waves = [{ name: 'Gelombang 1', start: '2000-01-01', end: '', fees: [{ label: 'Pendaftaran', amount: 0 }, { label: 'Infaq', amount: 200_000 }] }];
      settings.levels.paud.documents = { foto: 'off' };
    });
    await openTab('', '/ppdb/paud/daftar');
    await until(() => container.querySelector('form.pf-form') !== null);
    // Beside the form: what to have at hand, without the proof or the account to pay into.
    const prep = container.querySelector('.dp-card')!.textContent;
    expect(prep).toContain('Akta kelahiran (boleh menyusul)');
    expect(prep).not.toContain('Bukti transfer');
    expect(prep).not.toContain('Foto anak');
    expect(container.querySelector('.dp-pay')).toBeNull();

    pick('pf-group', 'TK A');
    await next();
    fillChild('Ahmad Contoh', '3507010101210001');
    await next();
    fillHome();
    await next();
    fillParents();
    await next();
    type('pf-contact-phone', '0812 3456 7890');
    await next();
    expect(container.querySelector('#pf-documents-transfer')).toBeNull();
    expect(container.querySelector('#pf-documents-foto')).toBeNull();
    expect(container.querySelector('.pf-pay')).toBeNull();
    await upload('kk');
    await next();
    await send();
    expect(text()).toContain('Pendaftaran terkirim.');
    expect(getDatabase().prepare('SELECT documents IS NOT NULL AS sent, requested FROM ppdb_applications').get()).toEqual({
      sent: 1,
      requested: JSON.stringify([
        { kind: 'kk', required: true },
        { kind: 'akta', required: false },
      ]),
    });
  });

  it('marks the NIK when that child already registered for the level', async () => {
    await configure((settings) => {
      settings.levels.sd.open = true;
    });
    await openTab('', '/ppdb/sd/daftar');
    await until(() => container.querySelector('form.pf-form') !== null);
    await fillForm('Kelas 1', 'sd');
    await send();
    expect(text()).toContain('Pendaftaran terkirim.');

    container.querySelector<HTMLButtonElement>('.pf-again')!.click();
    await until(() => container.querySelector('form.pf-form') !== null);
    pick('pf-group', 'Kelas 1');
    await next();
    fillChild('Ahmad Contoh', '3507010101210001');
    for (let step = 0; step < 4; step += 1) await next();
    await uploadRequired('sd');
    await next();
    await send(120_000);
    await until(() => text().includes('NIK ini sudah terdaftar tahun ajaran ini.'));
    expect(stepTitle()).toBe('Data anak');
    expect(byId('pf-student-nik').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('PPDB in the admin', () => {
  async function registered(): Promise<string> {
    await configure((settings) => {
      settings.levels.paud.open = true;
    });
    await openTab('', '/ppdb/paud/daftar');
    await until(() => container.querySelector('form.pf-form') !== null);
    await fillForm();
    await send();
    expect(text()).toContain('Pendaftaran terkirim.');
    application?.unmount();
    application = undefined;
    container.replaceChildren();
    return (getDatabase().prepare('SELECT id FROM ppdb_applications').get() as { id: string }).id;
  }

  it('lists the registration, links the downloads, and saves a review', async () => {
    const id = await registered();
    await openTab(committee.cookie, '/admin/ppdb');
    await until(() => container.querySelector(`[data-application-id="${id}"]`) !== null);

    const row = container.querySelector(`[data-application-id="${id}"]`)!;
    expect(row.textContent).toContain('Ahmad Contoh');
    expect(row.textContent).toContain('TK A');
    const downloads = [...container.querySelectorAll<HTMLAnchorElement>('.ap-export a')].map((link) => link.getAttribute('href'));
    expect(downloads).toEqual(['/api/ppdb/applications/export?format=xlsx', '/api/ppdb/applications/export?format=csv']);
    expect(container.querySelector('.ap-export-note')?.textContent).toContain('NIK dan NISN tetap utuh');

    row.querySelector<HTMLAnchorElement>('a')!.click();
    await until(() => text().includes('Status pendaftaran'));
    expect(router.currentRoute.value.name).toBe('ppdb-applicant');
    expect(text()).toContain('3507000000000002');
    expect(text()).toContain('WhatsApp 0812-3456-7890');
    // The documents the family sent, each opening from the committee's private route.
    const opened = [...container.querySelectorAll<HTMLAnchorElement>('.apl-docs a')].map((link) => link.getAttribute('href'));
    expect(opened).toEqual([`/api/ppdb/applications/${id}/documents/kk`, `/api/ppdb/applications/${id}/documents/transfer`]);
    expect(container.querySelector('.apl-docs')?.textContent).toContain('Belum diunggah (boleh menyusul)');

    const status = [...container.querySelectorAll('select')].find((select) => select.querySelector('option[value="diterima"]'))!;
    status.value = 'diterima';
    status.dispatchEvent(new Event('change'));
    await settle();
    container.querySelector<HTMLFormElement>('form.apl-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(getDatabase().prepare('SELECT status, revision FROM ppdb_applications WHERE id = ?').get(id)).toEqual({ status: 'diterima', revision: 2 });
  });

  it('shows the note another member saved meanwhile, so a second save never drops it unseen', async () => {
    const id = await registered();
    await openTab(committee.cookie, `/admin/ppdb/${id}`);
    await until(() => text().includes('Status pendaftaran'));
    // Another member saves a note after this page was opened.
    getDatabase().prepare("UPDATE ppdb_applications SET note = 'Ijazah belum dilampirkan.', revision = revision + 1 WHERE id = ?").run(id);

    const note = container.querySelector<HTMLTextAreaElement>('form.apl-form textarea')!;
    note.value = 'Berkas lengkap.';
    note.dispatchEvent(new Event('input'));
    await settle();
    container.querySelector<HTMLFormElement>('form.apl-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    expect(note.value).toBe('Berkas lengkap.');
    expect(text()).toContain('Catatan yang baru disimpan panitia lain: Ijazah belum dilampirkan.');
    expect(getDatabase().prepare('SELECT note FROM ppdb_applications WHERE id = ?').get(id)).toEqual({ note: 'Ijazah belum dilampirkan.' });

    // Saving again is now a choice made with both notes in view; the hint goes once saved.
    container.querySelector<HTMLFormElement>('form.apl-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(getDatabase().prepare('SELECT note, revision FROM ppdb_applications WHERE id = ?').get(id)).toEqual({ note: 'Berkas lengkap.', revision: 3 });
    expect(text()).not.toContain('Catatan yang baru disimpan panitia lain');
  });

  it('sets which documents each school asks for, and the transfer proof per wave', async () => {
    await configure((settings) => {
      settings.levels.paud.waves = [{ name: 'Gelombang 1', start: '', end: '', fees: [{ label: 'Pendaftaran', amount: 0 }] }];
    });
    await openTab(committee.cookie, '/admin/ppdb/pengaturan');
    await until(() => container.querySelector('form.pp') !== null);
    const proof = () => container.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Minta bukti transfer di Gelombang 1"]');
    // Off by itself: registration in this wave is free.
    expect(proof()?.getAttribute('aria-checked')).toBe('false');
    expect(text()).toContain('Mati karena biaya pendaftarannya gratis.');
    proof()!.click();
    await settle();
    expect(proof()?.getAttribute('aria-checked')).toBe('true');

    const mode = (kind: string, value: string) => container.querySelector<HTMLInputElement>(`input[name="pd-paud-${kind}"][value="${value}"]`)!;
    mode('akta', 'required').click();
    await settle();
    expect(mode('akta', 'required').closest('label')?.classList.contains('is-on')).toBe(true);
    // A proof no wave asks for: its per-wave switch goes.
    mode('transfer', 'off').click();
    await settle();
    expect(proof()).toBeNull();
    mode('transfer', 'required').click();
    await settle();

    container.querySelector<HTMLFormElement>('form.pp')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await until(() => text().includes('Disimpan'));
    const saved = JSON.parse((getDatabase().prepare('SELECT data FROM ppdb_settings').get() as { data: string }).data) as PpdbSettings;
    expect(saved.levels.paud.documents).toEqual({ akta: 'required', transfer: 'required' });
    expect(saved.levels.paud.waves[0]!.transferProof).toBe(true);
  });

  it('prints the biodata on A4 with the documents after it', async () => {
    const id = await registered();
    await openTab(committee.cookie, `/admin/ppdb/${id}`);
    await until(() => text().includes('Status pendaftaran'));
    [...container.querySelectorAll<HTMLAnchorElement>('a')].find((link) => link.textContent?.includes('Cetak biodata dan berkas'))!.click();
    await until(() => text().includes('Formulir Pendaftaran Peserta Didik Baru'));
    expect(router.currentRoute.value.name).toBe('ppdb-applicant-print');
    // Outside the admin shell: only the pages as they print.
    expect(container.querySelector('.im-shell, aside nav')).toBeNull();
    const sheet = container.querySelector('.pr-bio')!;
    const { code } = getDatabase().prepare('SELECT code FROM ppdb_applications WHERE id = ?').get(id) as { code: string };
    const year = Number(code.split('-')[1]);
    expect(sheet.textContent).toContain(code);
    expect(sheet.textContent).toContain(`Tahun ajaran ${year}/${year + 1}`);
    expect(sheet.textContent).toContain('Budi Contoh');
    expect([...sheet.querySelectorAll('.pr-checks li')].map((item) => item.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '✓ Kartu Keluarga',
      'Akta kelahiran · menyusul',
      'Foto anak terbaru · menyusul',
      '✓ Bukti transfer biaya pendaftaran',
    ]);
  });

  it('keeps the review and delete controls from a committee member who can only read', async () => {
    const id = await registered();
    const reader = await signUp('Pembaca PPDB');
    grantRole(reader.id, 'reader-ppdb', ['ppdb.view']);
    await openTab(reader.cookie, `/admin/ppdb/${id}`);
    await until(() => text().includes('Status pendaftaran'));
    expect(container.querySelector('form.apl-form')).toBeNull();
    expect(text()).toContain('Hanya pengurus PPDB yang bisa mengubah status.');
    expect(text()).not.toContain('Hapus data pendaftar');
    expect(text()).not.toContain('Pengaturan PPDB');
  });
});
