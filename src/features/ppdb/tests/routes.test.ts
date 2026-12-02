import { Hono } from 'hono';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDatabase } from '../../../shared/database';
import type { AccessRule } from '../../../shared/security/access';
import { createPpdbRoutes, ppdbAccess, type Application, type PpdbServerHost } from '..';
import { emptyPpdbSettings, EXPORT_COLUMNS, MIN_FILL_MS, PPDB_REFUSAL_CODES, type ApplicationInput, type ApplicationPage, type PpdbForm, type PpdbSettings, type Receipt } from '../contract';

/**
 * PPDB's routes with a stand-in host and clock: a committee member who may
 * read, one who may also manage, and visitors with no session. Every name
 * and number here is made up.
 */
const READER = 'reader';
const MANAGER = 'manager';
const GRANTS: Record<string, string[]> = { [READER]: ['ppdb.view'], [MANAGER]: ['ppdb.view', 'ppdb.manage'] };

let clock = Date.parse('2026-11-20T03:00:00Z');
const reports: { action: string; targetLabel?: string | null; metadata?: unknown }[] = [];
const host: PpdbServerHost = {
  sessionCookieName: 'sid',
  resolveActor: (token) => (token && GRANTS[token] ? { id: token } : undefined),
  access: ppdbAccess('ppdb'),
  allows: (actorId, rule: AccessRule) => 'permission' in rule && GRANTS[actorId]?.includes(rule.permission) === true,
  report: (activity) => reports.push(activity),
  now: () => clock,
};
const app = new Hono().route('/api/ppdb', createPpdbRoutes(host));

function send(actor: string | null, method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (actor) headers.Cookie = `sid=${actor}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return app.request(`/api/ppdb${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

const data = async <T>(response: Response): Promise<T> => ((await response.json()) as { data: T }).data;

type LevelChange = Partial<PpdbSettings['levels']['sd']>;
async function settings(change: { academicYear?: string; sd?: LevelChange; paud?: LevelChange }): Promise<void> {
  const { record } = await data<{ record: { settings: PpdbSettings; revision: number } }>(await send(MANAGER, 'GET', '/settings'));
  const next: PpdbSettings = {
    academicYear: change.academicYear ?? record.settings.academicYear,
    levels: { sd: { ...record.settings.levels.sd, ...change.sd }, paud: { ...record.settings.levels.paud, ...change.paud } },
  };
  const response = await send(MANAGER, 'PUT', '/settings', { settings: next, revision: record.revision });
  expect(response.status, await response.clone().text()).toBe(200);
}

/** Opens the form as a visitor and waits as long as a person takes to fill it. */
async function openForm(): Promise<string> {
  const form = await data<PpdbForm>(await send(null, 'GET', '/form'));
  clock += MIN_FILL_MS + 30_000;
  return form.token;
}

const parent = (name: string, nik: string) => ({
  name,
  nik,
  birthYear: 1988,
  education: 'D4/S1' as const,
  job: 'Karyawan swasta' as const,
  income: 'Rp2.000.000 – Rp4.999.999' as const,
});
const student = (overrides: Partial<ApplicationInput['student']> = {}): ApplicationInput['student'] => ({
  name: 'Ahmad Contoh',
  gender: 'L',
  nisn: '',
  citizenship: 'WNI',
  nik: '3507010101210001',
  familyCard: '3507010101210099',
  birthPlace: 'Malang',
  birthDate: '2021-05-17',
  religion: 'Islam',
  childOrder: 1,
  siblings: 1,
  kip: 'tidak',
  ...overrides,
});

function applicant(overrides: Partial<ApplicationInput> = {}): ApplicationInput {
  return {
    level: 'paud',
    group: 'TK A',
    registrationType: 'baru',
    student: student(),
    address: {
      street: 'Jl. Contoh No. 1',
      rt: '1',
      rw: '2',
      village: 'Bululawang',
      district: 'Bululawang',
      postalCode: '65171',
      residence: 'Bersama orang tua',
      transport: 'Kendaraan pribadi',
      distance: 'kurang',
      travelHours: 0,
      travelMinutes: 10,
    },
    father: parent('Budi Contoh', '3507000000000001'),
    mother: parent('Siti Contoh', '3507000000000002'),
    contact: { phone: '0812 3456 7890' },
    agreement: true,
    website: '',
    token: '',
    ...overrides,
  };
}
const sdChild = (overrides: Partial<ApplicationInput['student']> = {}) =>
  ({ level: 'sd', group: 'Kelas 1', student: student({ birthDate: '2019-03-01', nik: '3507010101190002', ...overrides }) }) satisfies Partial<ApplicationInput>;

async function register(overrides: Partial<ApplicationInput> = {}): Promise<Response> {
  const token = await openForm();
  return send(null, 'POST', '/applications', applicant({ token, ...overrides }));
}

const CONTACT = { name: 'Panitia Contoh', phone: '6281200000001' };

beforeEach(async () => {
  getDatabase().prepare('DELETE FROM ppdb_applications').run();
  getDatabase().prepare('DELETE FROM ppdb_sequences').run();
  getDatabase().prepare('DELETE FROM ppdb_settings').run();
  reports.length = 0;
  clock = Date.parse('2026-11-20T03:00:00Z');
  await settings({
    academicYear: '2027/2028',
    paud: { open: true, nextSteps: 'Observasi anak hari Sabtu.', groupLink: 'https://chat.whatsapp.com/contoh-paud', contacts: [CONTACT] },
    sd: { open: true, nextSteps: 'Tes baca hari Senin.' },
  });
});

describe('the public registration form', () => {
  it('shows each school’s announcement but keeps the after-registration text for the receipt', async () => {
    await settings({ paud: { waves: [{ name: 'Gelombang 1', start: '2027-01-20', end: '2027-02-20', fees: [{ label: 'Pendaftaran', amount: 0 }] }] } });
    const form = await data<PpdbForm>(await send(null, 'GET', '/form'));
    expect(form.academicYear).toBe('2027/2028');
    expect(form.token).not.toBe('');
    expect(form.levels.paud).toMatchObject({ open: true, contacts: [CONTACT], waves: [{ name: 'Gelombang 1', fees: [{ label: 'Pendaftaran', amount: 0 }] }] });
    expect(form.levels.paud).not.toHaveProperty('nextSteps');
    expect(form.levels.paud).not.toHaveProperty('groupLink');
  });

  it('registers a child with the next number for the level and hands back the school’s next steps', async () => {
    const first = await register();
    expect(first.status, await first.clone().text()).toBe(201);
    const { receipt } = await data<{ receipt: Receipt }>(first);
    expect(receipt).toEqual({
      code: 'PAUD-2027-0001',
      level: 'paud',
      group: 'TK A',
      name: 'Ahmad Contoh',
      createdAt: clock,
      nextSteps: 'Observasi anak hari Sabtu.',
      groupLink: 'https://chat.whatsapp.com/contoh-paud',
      confirm: CONTACT,
    });

    const second = await register({ student: student({ name: 'Fatimah Contoh', gender: 'P', nik: '3507010101210003' }) });
    expect((await data<{ receipt: Receipt }>(second)).receipt.code).toBe('PAUD-2027-0002');
    const sd = await register(sdChild());
    expect((await data<{ receipt: Receipt }>(sd)).receipt).toMatchObject({ code: 'SD-2027-0001', groupLink: '', confirm: null });

    const row = getDatabase().prepare("SELECT phone, nik, group_name, data FROM ppdb_applications WHERE code = 'PAUD-2027-0001'").get() as Record<string, string>;
    expect(row).toMatchObject({ phone: '6281234567890', nik: '3507010101210001', group_name: 'TK A' });
    const stored = JSON.parse(row.data!) as Record<string, unknown>;
    expect(stored).not.toHaveProperty('token');
    expect(stored).not.toHaveProperty('agreement');
    expect(stored).toMatchObject({ address: { rt: '001', rw: '002' }, student: { specialNeeds: ['Tidak'] } });
  });

  it('refuses the same NIK twice for one level in a season, but takes it for the other level', async () => {
    expect((await register()).status).toBe(201);
    const again = await register();
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: 'ALREADY_REGISTERED' });
    expect((await register(sdChild({ nik: '3507010101210001' }))).status).toBe(201);
  });

  it('numbers and checks repeats per season, so a season running past New Year keeps one numbering', async () => {
    clock = Date.parse('2026-12-30T03:00:00Z');
    expect((await data<{ receipt: Receipt }>(await register())).receipt.code).toBe('PAUD-2027-0001');
    clock = Date.parse('2027-01-05T03:00:00Z');
    expect((await register()).status).toBe(409);
    const january = await register({ student: student({ nik: '3507010101210003' }) });
    expect((await data<{ receipt: Receipt }>(january)).receipt.code).toBe('PAUD-2027-0002');

    // With no season set, the calendar year in WIB counts: 31 Dec 18:00 UTC is already 1 Jan in Bululawang.
    await settings({ academicYear: '' });
    clock = Date.parse('2027-12-31T18:00:00Z') - MIN_FILL_MS - 30_000;
    expect((await data<{ receipt: Receipt }>(await register({ student: student({ nik: '3507010101210004' }) }))).receipt.code).toBe('PAUD-2028-0001');
  });

  it('never hands a deleted registration’s number to another child', async () => {
    await register();
    const second = await data<{ receipt: Receipt }>(await register({ student: student({ nik: '3507010101210003' }) }));
    expect(second.receipt.code).toBe('PAUD-2027-0002');
    const { id } = getDatabase().prepare("SELECT id FROM ppdb_applications WHERE code = 'PAUD-2027-0002'").get() as { id: string };
    expect((await send(MANAGER, 'DELETE', `/applications/${id}`)).status).toBe(200);
    const next = await register({ student: student({ nik: '3507010101210004' }) });
    expect((await data<{ receipt: Receipt }>(next)).receipt.code).toBe('PAUD-2027-0003');
  });

  it('names each field a person must fix', async () => {
    const response = await register({
      student: student({ nisn: '12345', birthDate: '2021-02-30' }),
      father: parent('Budi Contoh', '3507'),
      address: { ...applicant().address, postalCode: 'abc' },
      contact: { phone: '12' },
      agreement: false as unknown as true,
    });
    expect(response.status).toBe(422);
    const { errors } = (await response.json()) as { errors: Record<string, string[]> };
    expect(Object.keys(errors).sort()).toEqual(['address.postalCode', 'agreement', 'contact.phone', 'father.nik', 'student.birthDate', 'student.nisn']);
  });

  it('runs the F-PD’s cross-checks once each field is well formed', async () => {
    const response = await register({
      group: 'Kelas 1',
      registrationType: 'pindahan',
      student: student({ nik: '3507010101210099', birthDate: '2010-01-01', childOrder: 3, siblings: 0 }),
      address: { ...applicant().address, distance: 'lebih', travelMinutes: 0 },
      guardian: { nik: '3507000000000003' },
      welfare: { kind: 'PKH' },
    });
    expect(response.status).toBe(422);
    const { errors } = (await response.json()) as { errors: Record<string, string[]> };
    expect(errors).toEqual({
      group: ['Pilih kelompok KB, TK A atau TK B'],
      previousSchool: ['Tulis nama sekolah sebelumnya'],
      'student.familyCard': ['Nomor KK tertukar dengan NIK; keduanya berbeda'],
      'student.birthDate': ['Periksa lagi tahun lahir anak'],
      'student.childOrder': ['Urutan anak lebih besar dari jumlah saudara ditambah satu'],
      'address.distanceKm': ['Tulis jaraknya dalam kilometer'],
      'address.travelMinutes': ['Tulis lama perjalanan ke sekolah'],
      'guardian.name': ['Tulis nama wali, atau kosongkan semua isian wali'],
      'welfare.number': ['Tulis nomor kartu'],
    });
  });

  it('turns away scripts: a filled hidden field, no opened form, or a post within seconds', async () => {
    const honeypot = await register({ website: 'https://spam.example' });
    expect(honeypot.status).toBe(400);
    expect(await honeypot.json()).toMatchObject({ code: 'SPAM_REFUSED' });

    expect((await send(null, 'POST', '/applications', applicant({ token: '' }))).status).toBe(400);
    expect((await send(null, 'POST', '/applications', applicant({ token: `${clock.toString(36)}.forged` }))).status).toBe(400);

    const form = await data<PpdbForm>(await send(null, 'GET', '/form'));
    clock += 1_000;
    expect((await send(null, 'POST', '/applications', applicant({ token: form.token }))).status).toBe(400);

    clock += 13 * 60 * 60 * 1000;
    const stale = await send(null, 'POST', '/applications', applicant({ token: form.token }));
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: 'FORM_EXPIRED' });

    expect(getDatabase().prepare('SELECT COUNT(*) AS count FROM ppdb_applications').get()).toEqual({ count: 0 });
  });

  it('takes no registration for a school whose form is closed, nor any while both are', async () => {
    await settings({ sd: { open: false } });
    const closedSd = await register(sdChild());
    expect(closedSd.status).toBe(403);
    expect(await closedSd.json()).toMatchObject({ code: 'PPDB_CLOSED' });
    expect((await register()).status).toBe(201);

    const token = await openForm();
    await settings({ paud: { open: false } });
    const form = await data<PpdbForm>(await send(null, 'GET', '/form'));
    expect(form.token).toBe('');
    expect([form.levels.sd.open, form.levels.paud.open]).toEqual([false, false]);
    const response = await send(null, 'POST', '/applications', applicant({ token, student: student({ nik: '3507010101210003' }) }));
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'PPDB_CLOSED' });
  });
});

describe('the committee', () => {
  async function seedThree(): Promise<void> {
    await register();
    await register({ student: student({ name: 'Fatimah Contoh', gender: 'P', nik: '3507010101210003' }) });
    await register({ ...sdChild({ name: 'Umar Contoh' }), registrationType: 'pindahan', group: 'Kelas 3', previousSchool: 'SD Contoh 2' });
  }

  it('lists registrations by level with search and counts, and keeps them from visitors', async () => {
    await seedThree();
    expect((await send(null, 'GET', '/applications')).status).toBe(401);

    const paud = await data<ApplicationPage>(await send(READER, 'GET', '/applications?level=paud'));
    expect(paud.items.map((item) => [item.code, item.group])).toEqual([
      ['PAUD-2027-0002', 'TK A'],
      ['PAUD-2027-0001', 'TK A'],
    ]);
    expect(paud.counts).toEqual({ sd: { baru: 1, diverifikasi: 0, diterima: 0, ditolak: 0 }, paud: { baru: 2, diverifikasi: 0, diterima: 0, ditolak: 0 } });

    const byName = await data<ApplicationPage>(await send(READER, 'GET', '/applications?q=Umar'));
    expect(byName.items.map((item) => item.name)).toEqual(['Umar Contoh']);
    const byNik = await data<ApplicationPage>(await send(READER, 'GET', '/applications?q=3507010101210003'));
    expect(byNik.items.map((item) => item.name)).toEqual(['Fatimah Contoh']);
  });

  it('reviews a registration only with the manage permission, and merges no stale save', async () => {
    await seedThree();
    const [item] = (await data<ApplicationPage>(await send(READER, 'GET', '/applications?level=sd'))).items;
    const { application } = await data<{ application: Application }>(await send(READER, 'GET', `/applications/${item!.id}`));
    expect(application).toMatchObject({ code: 'SD-2027-0001', group: 'Kelas 3', previousSchool: 'SD Contoh 2', father: { nik: '3507000000000001' }, status: 'baru', revision: 1 });

    expect((await send(READER, 'PATCH', `/applications/${item!.id}`, { status: 'diterima', note: '', revision: 1 })).status).toBe(403);
    const saved = await send(MANAGER, 'PATCH', `/applications/${item!.id}`, { status: 'diterima', note: 'Berkas lengkap.', revision: 1 });
    expect((await data<{ application: Application }>(saved)).application).toMatchObject({ status: 'diterima', note: 'Berkas lengkap.', revision: 2 });
    expect((await send(MANAGER, 'PATCH', `/applications/${item!.id}`, { status: 'ditolak', note: '', revision: 1 })).status).toBe(409);
    expect(reports.at(-1)).toMatchObject({ action: 'ppdb.reviewed', targetLabel: 'SD-2027-0001' });

    expect((await send(READER, 'DELETE', `/applications/${item!.id}`)).status).toBe(403);
    expect((await send(MANAGER, 'DELETE', `/applications/${item!.id}`)).status).toBe(200);
    expect((await send(READER, 'GET', `/applications/${item!.id}`)).status).toBe(404);
  });

  it('exports a level as CSV that no spreadsheet runs as a formula', async () => {
    await seedThree();
    await register({ ...sdChild({ name: '=HYPERLINK("x")', nik: '3507010101190005' }) });
    const response = await send(READER, 'GET', '/applications/export?format=csv&level=sd');
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="pendaftar-ppdb-sd-2026-11-20.csv"');
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await response.arrayBuffer());
    expect(text.startsWith('﻿No. pendaftaran,Tanggal daftar,Jenjang,Kelas/kelompok,Jenis pendaftaran,Sekolah asal,Status,Nama lengkap,')).toBe(true);
    const lines = text.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('SD-2027-0001,2026-11-20,SD,Kelas 3,Pindahan,SD Contoh 2,Baru,Umar Contoh,L,,3507010101190002,3507010101210099,Malang,2019-03-01,');
    expect(lines[2]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(reports.at(-1)).toMatchObject({ action: 'ppdb.exported', targetLabel: '2 pendaftar SD', metadata: { format: 'csv', level: 'sd', count: 2 } });
  });

  it('exports an Excel workbook whose numbers stay text', async () => {
    await seedThree();
    const response = await send(READER, 'GET', '/applications/export?format=xlsx');
    expect(response.headers.get('content-type')).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const files = unzip(Buffer.from(await response.arrayBuffer()));
    expect([...files.keys()].sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
    const sheet = files.get('xl/worksheets/sheet1.xml')!;
    expect(sheet.match(/<row /g)).toHaveLength(4);
    expect(sheet).toContain('<c r="K2" t="inlineStr"><is><t xml:space="preserve">3507010101190002</t></is></c>');
    expect(sheet).toContain('<c r="W2" t="inlineStr"><is><t xml:space="preserve">001</t></is></c>');
    expect(sheet).toContain(`<autoFilter ref="A1:${column(EXPORT_COLUMNS.length)}4"/>`);
  });

  it('keeps the settings to managers and checks what they save', async () => {
    expect((await send(READER, 'GET', '/settings')).status).toBe(403);
    const empty = emptyPpdbSettings();
    const link = await send(MANAGER, 'PUT', '/settings', { settings: { ...empty, levels: { ...empty.levels, paud: { ...empty.levels.paud, groupLink: 'javascript:alert(1)' } } }, revision: 1 });
    expect(link.status).toBe(422);
    const wave = { name: 'Gelombang 1', start: '2027-02-20', end: '2027-01-20', fees: [] };
    const backwards = await send(MANAGER, 'PUT', '/settings', { settings: { ...empty, levels: { ...empty.levels, sd: { ...empty.levels.sd, waves: [wave] } } }, revision: 1 });
    expect(((await backwards.json()) as { errors: Record<string, string[]> }).errors).toEqual({ 'settings.levels.sd.waves.0.end': ['Tanggal selesai tidak boleh sebelum tanggal mulai'] });
    for (const academicYear of ['2027', '2027/2029', '27/28', 'Tahun 2027']) {
      const refused = await send(MANAGER, 'PUT', '/settings', { settings: { ...empty, academicYear }, revision: 1 });
      expect(refused.status, academicYear).toBe(422);
      expect(((await refused.json()) as { errors: Record<string, string[]> }).errors).toEqual({ 'settings.academicYear': ['Tulis dua tahun berurutan, seperti 2026/2027'] });
    }
    expect(reports.at(-1)).toMatchObject({ action: 'ppdb.configured', targetLabel: 'SD dibuka, PAUD dibuka', metadata: { sd: true, paud: true } });
  });
});

/** The spreadsheet column letter of a 1-based column number. */
function column(index: number): string {
  let name = '';
  for (let rest = index; rest > 0; rest = Math.floor((rest - 1) / 26)) name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

describe('the contract', () => {
  it('declares every refusal code the routes send', () => {
    const source = readFileSync('src/features/ppdb/server/routes.ts', 'utf8');
    const sent = [...source.matchAll(/, '([A-Z][A-Z0-9_]+)'(?=\)|, \{)/g)].map((match) => match[1]!);
    expect(new Set(sent)).toEqual(new Set(['APPLICATION_NOT_FOUND', 'PPDB_CLOSED', 'SPAM_REFUSED', 'FORM_EXPIRED', 'ALREADY_REGISTERED', 'STALE_REVISION']));
    expect(sent.filter((code) => !(PPDB_REFUSAL_CODES as readonly string[]).includes(code))).toEqual([]);
  });
});

/** Reads a ZIP archive's entries by walking its local headers, as Excel would. */
function unzip(archive: Buffer): Map<string, string> {
  const files = new Map<string, string>();
  let offset = 0;
  while (archive.readUInt32LE(offset) === 0x04034b50) {
    const size = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extra = archive.readUInt16LE(offset + 28);
    const name = archive.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
    const start = offset + 30 + nameLength + extra;
    files.set(name, inflateRawSync(archive.subarray(start, start + size)).toString('utf8'));
    offset = start + size;
  }
  return files;
}
