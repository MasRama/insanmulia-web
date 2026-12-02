import { z } from 'zod';
import { API_REFUSAL_CODES } from '../../shared/security/codes';
import type { AccessRule } from '../../shared/security/access';
import { permissionRules } from '../../shared/security/access';
import type { ActivityDeclaration } from '../../shared/security/activity';
import type { PermissionDeclaration } from '../../shared/security/permissions';

export const featureName = 'ppdb' as const;
export type FeatureName = typeof featureName;

/**
 * PPDB is the online registration for new students of SDIT and PAUD Insan
 * Mulia: each school's announcement (fees per wave, schedule, how to
 * register), one form whose fields follow the national student form (F-PD,
 * the Dapodik "Formulir Peserta Didik"), and the committee's list of
 * applicants with their status and a CSV or Excel export.
 */
export const LEVELS = ['sd', 'paud'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = { sd: 'SD', paud: 'PAUD' };
export const LEVEL_NAME: Record<Level, string> = { sd: 'SDIT Insan Mulia', paud: 'PAUD Insan Mulia' };

/** The class or group a child registers for: PAUD's play group and kindergarten years, SD's grades (a transfer may join a later one). */
export const GROUPS: Record<Level, readonly string[]> = {
  paud: ['KB', 'TK A', 'TK B'],
  sd: ['Kelas 1', 'Kelas 2', 'Kelas 3', 'Kelas 4', 'Kelas 5', 'Kelas 6'],
};
export const GROUP_HINT: Record<string, string> = { KB: 'Kelompok Bermain, usia 2–4 tahun', 'TK A': 'usia 4–5 tahun', 'TK B': 'usia 5–6 tahun' };

export const REGISTRATION_TYPES = ['baru', 'pindahan', 'kembali'] as const;
export const REGISTRATION_TYPE_LABEL: Record<(typeof REGISTRATION_TYPES)[number], string> = { baru: 'Siswa baru', pindahan: 'Pindahan', kembali: 'Kembali bersekolah' };

export const GENDERS = ['L', 'P'] as const;
export const GENDER_LABEL: Record<(typeof GENDERS)[number], string> = { L: 'Laki-laki', P: 'Perempuan' };

// The choices below are the F-PD's own, in its order.
export const RELIGIONS = ['Islam', 'Kristen/Protestan', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu', 'Kepercayaan kepada Tuhan YME'] as const;
export const CITIZENSHIPS = ['WNI', 'WNA'] as const;
export const CITIZENSHIP_LABEL: Record<(typeof CITIZENSHIPS)[number], string> = { WNI: 'Indonesia (WNI)', WNA: 'Asing (WNA)' };
export const SPECIAL_NEEDS = [
  'Tidak',
  'Netra (A)',
  'Rungu (B)',
  'Grahita ringan (C)',
  'Grahita sedang (C1)',
  'Daksa ringan (D)',
  'Daksa sedang (D1)',
  'Laras (E)',
  'Wicara (F)',
  'Tuna ganda (G)',
  'Hiperaktif (H)',
  'Cerdas istimewa (I)',
  'Bakat istimewa (J)',
  'Kesulitan belajar (K)',
  'Narkoba (N)',
  'Indigo (O)',
  'Down syndrome (P)',
  'Autis (Q)',
] as const;
export const RESIDENCES = ['Bersama orang tua', 'Wali', 'Kos', 'Asrama', 'Panti asuhan'] as const;
export const TRANSPORTS = [
  'Jalan kaki',
  'Kendaraan pribadi',
  'Kendaraan umum/angkot',
  'Jemputan sekolah',
  'Kereta api',
  'Ojek',
  'Andong/bendi/sado/dokar/delman/becak',
  'Perahu penyeberangan/rakit/getek',
  'Lainnya',
] as const;
export const DISTANCES = ['kurang', 'lebih'] as const;
export const DISTANCE_LABEL: Record<(typeof DISTANCES)[number], string> = { kurang: 'Kurang dari 1 km', lebih: 'Lebih dari 1 km' };
export const EDUCATION = ['Tidak sekolah', 'Putus SD', 'SD sederajat', 'SMP sederajat', 'SMA sederajat', 'D1', 'D2', 'D3', 'D4/S1', 'S2', 'S3'] as const;
export const JOBS = [
  'Tidak bekerja',
  'Nelayan',
  'Petani',
  'Peternak',
  'PNS/TNI/POLRI',
  'Karyawan swasta',
  'Pedagang kecil',
  'Pedagang besar',
  'Wiraswasta',
  'Wirausaha',
  'Buruh',
  'Pensiunan',
  'Meninggal dunia',
] as const;
export const INCOMES = [
  'Kurang dari Rp500.000',
  'Rp500.000 – Rp999.999',
  'Rp1.000.000 – Rp1.999.999',
  'Rp2.000.000 – Rp4.999.999',
  'Rp5.000.000 – Rp20.000.000',
  'Lebih dari Rp20.000.000',
  'Tidak berpenghasilan',
] as const;
export const ACHIEVEMENT_KINDS = ['Sains', 'Seni', 'Olahraga', 'Lain-lain'] as const;
export const ACHIEVEMENT_LEVELS = ['Sekolah', 'Kecamatan', 'Kabupaten', 'Provinsi', 'Nasional', 'Internasional'] as const;
export const SCHOLARSHIP_KINDS = ['Anak berprestasi', 'Anak miskin', 'Pendidikan', 'Unggulan'] as const;
export const WELFARE_KINDS = ['PKH', 'PIP', 'Kartu Perlindungan Sosial', 'Kartu Keluarga Sejahtera', 'Kartu Kesehatan'] as const;

export const STATUSES = ['baru', 'diverifikasi', 'diterima', 'ditolak'] as const;
export type ApplicationStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ApplicationStatus, string> = { baru: 'Baru', diverifikasi: 'Diverifikasi', diterima: 'Diterima', ditolak: 'Tidak diterima' };

export const PPDB_PERMISSIONS = [
  { action: 'view', name: 'Lihat pendaftar PPDB', description: 'Melihat dan mengunduh data pendaftar PPDB' },
  { action: 'manage', name: 'Kelola PPDB', description: 'Mengubah status pendaftar, menghapus data, dan mengatur pengumuman serta formulir PPDB' },
] as const satisfies readonly PermissionDeclaration[];

export interface PpdbAccess {
  readonly view: AccessRule;
  readonly manage: AccessRule;
}

export function ppdbAccess(resource: string): PpdbAccess {
  const rule = permissionRules(resource, PPDB_PERMISSIONS);
  return { view: rule('view'), manage: rule('manage') };
}

/** What PPDB reports to the activity trail. Applicants sign up without an account, so only the committee's actions are recorded. */
export const PPDB_ACTIVITY = [
  { action: 'reviewed', label: 'Status pendaftar diubah', kind: 'update' },
  { action: 'deleted', label: 'Data pendaftar dihapus', kind: 'delete' },
  { action: 'exported', label: 'Data pendaftar diunduh', kind: 'access' },
  { action: 'configured', label: 'Pengaturan PPDB diubah', kind: 'update' },
] as const satisfies readonly ActivityDeclaration[];

/** Every code the PPDB API answers a refusal with. */
export const PPDB_REFUSAL_CODES = [
  ...API_REFUSAL_CODES,
  'PPDB_CLOSED',
  'SPAM_REFUSED',
  'FORM_EXPIRED',
  'ALREADY_REGISTERED',
  'APPLICATION_NOT_FOUND',
  'DOCUMENT_NOT_FOUND',
  'UPLOAD_FAILED',
  'STALE_REVISION',
] as const;
export type PpdbRefusalCode = (typeof PPDB_REFUSAL_CODES)[number];

/** The fewest seconds a person needs to fill the form; a faster post is a script. */
export const MIN_FILL_MS = 5_000;
/** How long an opened form stays valid. */
export const FORM_TOKEN_MAX_AGE_MS = 12 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// The registration

const required = (min: number, max: number, label: string) =>
  z.string().trim().min(min, min <= 1 ? `${label} wajib diisi` : `${label} terlalu pendek`).max(max, `${label} terlalu panjang`);
const optional = (max: number, label: string) => z.string().trim().max(max, `${label} terlalu panjang`).default('');
const digits = (count: number, message: string) => z.string().trim().regex(new RegExp(`^\\d{${count}}$`), message);
const optionalDigits = (count: number, message: string) =>
  z.string().trim().refine((value) => value === '' || new RegExp(`^\\d{${count}}$`).test(value), message).default('');
const choice = <T extends readonly [string, ...string[]]>(values: T, message: string) => z.enum(values, { message });
const optionalChoice = <T extends readonly [string, ...string[]]>(values: T) => z.union([z.enum(values), z.literal('')]).default('');

/** RT and RW as Dapodik keeps them: three digits, "5" becomes "005". */
const neighbourhood = (label: 'RT' | 'RW') =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, `${label} ditulis angka, misalnya 5`)
    .transform((value) => value.padStart(3, '0'));

// An empty box means not filled in, not zero.
const blank = (value: unknown) => (value === '' || value === null ? undefined : value);
const wholeNumber = (label: string, min: number, max: number) =>
  z.preprocess(
    blank,
    z.coerce
      .number({ message: `${label} wajib diisi` })
      .int(`${label} ditulis angka bulat`)
      .min(min, `${label} paling sedikit ${min}`)
      .max(max, `${label} paling banyak ${max}`),
  );
const optionalNumber = (label: string, min: number, max: number) =>
  z
    .preprocess(
      blank,
      z.coerce
        .number({ message: `${label} ditulis angka` })
        .int(`${label} ditulis angka bulat`)
        .min(min, `${label} paling sedikit ${min}`)
        .max(max, `${label} paling banyak ${max}`)
        .optional(),
    )
    .transform((value) => value ?? null);

/** Indonesian numbers in any common spelling (0812…, +62 812…, 62812…), stored as 62812…. */
export function normalizePhone(value: string): string {
  const compact = value.replace(/[\s().-]/g, '');
  if (compact.startsWith('+62')) return `62${compact.slice(3)}`;
  if (compact.startsWith('0')) return `62${compact.slice(1)}`;
  return compact;
}

/** A date written YYYY-MM-DD that exists on the calendar. */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
/** The ages a child may register at: PAUD from the play group, SD from grade 1 up to a transfer into grade 6. */
export const AGE_RANGE: Record<Level, { min: number; max: number }> = { paud: { min: 1.5, max: 7.5 }, sd: { min: 5, max: 14 } };

const specialNeeds = (label: string) =>
  z
    .array(z.enum(SPECIAL_NEEDS))
    .min(1, `Pilih kebutuhan khusus ${label}, atau "Tidak"`)
    .max(SPECIAL_NEEDS.length)
    .transform((list) => [...new Set(list)])
    .refine((list) => !(list.includes('Tidak') && list.length > 1), '"Tidak" tidak bisa dipilih bersama yang lain')
    .default(['Tidak']);

function parentSchema(label: 'ayah' | 'ibu') {
  const thisYear = new Date().getFullYear();
  return z.object({
    name: required(2, 120, `Nama ${label} kandung`),
    nik: optionalDigits(16, `NIK ${label} berisi 16 angka, lihat di KTP atau KK`),
    birthYear: wholeNumber(`Tahun lahir ${label}`, 1930, thisYear - 14),
    education: choice(EDUCATION, `Pilih pendidikan terakhir ${label}`),
    job: choice(JOBS, `Pilih pekerjaan ${label}`),
    income: choice(INCOMES, `Pilih penghasilan bulanan ${label}`),
    specialNeeds: specialNeeds(label),
  });
}

const guardianSchema = z
  .object({
    name: optional(120, 'Nama wali'),
    nik: optionalDigits(16, 'NIK wali berisi 16 angka, lihat di KTP atau KK'),
    birthYear: optionalNumber('Tahun lahir wali', 1930, new Date().getFullYear() - 14),
    education: optionalChoice(EDUCATION),
    job: optionalChoice(JOBS),
    income: optionalChoice(INCOMES),
  })
  .default({ name: '', nik: '', birthYear: null, education: '', job: '', income: '' });

const achievementSchema = z.object({
  kind: choice(ACHIEVEMENT_KINDS, 'Pilih jenis prestasi'),
  level: choice(ACHIEVEMENT_LEVELS, 'Pilih tingkat prestasi'),
  name: required(3, 160, 'Nama prestasi'),
  year: wholeNumber('Tahun prestasi', 2000, new Date().getFullYear()),
  organizer: optional(160, 'Penyelenggara'),
  rank: optionalNumber('Peringkat', 1, 100),
});

const scholarshipSchema = z
  .object({
    kind: choice(SCHOLARSHIP_KINDS, 'Pilih jenis beasiswa'),
    note: optional(200, 'Keterangan'),
    startYear: wholeNumber('Tahun mulai', 2000, new Date().getFullYear()),
    endYear: optionalNumber('Tahun selesai', 2000, new Date().getFullYear() + 10),
  })
  .refine((value) => value.endYear === null || value.endYear >= value.startYear, { message: 'Tahun selesai tidak boleh sebelum tahun mulai', path: ['endYear'] });

/** One registration as the public form sends it. `website` is a field people never see; `token` dates when the form was opened. */
export const applicationInputSchema = z
  .object({
    level: choice(LEVELS, 'Pilih jenjang SD atau PAUD'),
    group: z.string().trim().min(1, 'Pilih kelas atau kelompok').max(20, 'Kelas atau kelompok terlalu panjang'),
    registrationType: choice(REGISTRATION_TYPES, 'Pilih jenis pendaftaran'),
    previousSchool: optional(120, 'Sekolah asal'),
    student: z.object({
      name: required(3, 120, 'Nama lengkap'),
      gender: choice(GENDERS, 'Pilih jenis kelamin'),
      nisn: optionalDigits(10, 'NISN berisi 10 angka; kosongkan bila belum punya'),
      citizenship: choice(CITIZENSHIPS, 'Pilih kewarganegaraan'),
      country: optional(80, 'Nama negara'),
      nik: required(1, 30, 'NIK'),
      familyCard: digits(16, 'Nomor KK berisi 16 angka'),
      birthPlace: required(2, 80, 'Tempat lahir'),
      birthDate: z.string().trim().min(1, 'Tanggal lahir wajib diisi').refine(isCalendarDate, 'Tanggal lahir tidak valid'),
      birthCertificate: optional(60, 'Nomor registrasi akta lahir'),
      religion: choice(RELIGIONS, 'Pilih agama'),
      specialNeeds: specialNeeds('anak'),
      childOrder: wholeNumber('Anak ke-', 1, 20),
      siblings: wholeNumber('Jumlah saudara kandung', 0, 20),
      kip: choice(['ya', 'tidak'] as const, 'Pilih apakah punya KIP'),
    }),
    address: z.object({
      street: required(3, 200, 'Alamat jalan'),
      rt: neighbourhood('RT'),
      rw: neighbourhood('RW'),
      hamlet: optional(80, 'Nama dusun'),
      village: required(2, 80, 'Desa atau kelurahan'),
      district: required(2, 80, 'Kecamatan'),
      postalCode: digits(5, 'Kode pos berisi 5 angka'),
      residence: choice(RESIDENCES, 'Pilih tempat tinggal'),
      transport: choice(TRANSPORTS, 'Pilih moda transportasi'),
      distance: choice(DISTANCES, 'Pilih jarak ke sekolah'),
      distanceKm: optionalNumber('Jarak', 1, 500),
      travelHours: wholeNumber('Jam', 0, 12),
      travelMinutes: wholeNumber('Menit', 0, 59),
    }),
    periodic: z
      .object({
        height: optionalNumber('Tinggi badan', 40, 200),
        weight: optionalNumber('Berat badan', 5, 150),
        head: optionalNumber('Lingkar kepala', 30, 70),
      })
      .default({ height: null, weight: null, head: null }),
    father: parentSchema('ayah'),
    mother: parentSchema('ibu'),
    guardian: guardianSchema,
    contact: z.object({
      phone: z
        .string()
        .trim()
        .transform(normalizePhone)
        .refine((value) => /^62\d{8,13}$/.test(value), 'Tulis nomor HP aktif, misalnya 081234567890'),
      homePhone: z
        .string()
        .trim()
        .transform((value) => value.replace(/[\s().-]/g, ''))
        .refine((value) => value === '' || /^\+?\d{6,15}$/.test(value), 'Tulis nomor telepon tanpa tanda baca')
        .default(''),
      email: z.union([z.literal(''), z.email('Alamat email tidak valid')]).default(''),
    }),
    achievements: z.array(achievementSchema).max(3, 'Paling banyak 3 prestasi').default([]),
    scholarships: z.array(scholarshipSchema).max(3, 'Paling banyak 3 beasiswa').default([]),
    welfare: z
      .object({ kind: optionalChoice(WELFARE_KINDS), number: optional(40, 'Nomor kartu'), nameOnCard: optional(120, 'Nama di kartu') })
      .default({ kind: '', number: '', nameOnCard: '' }),
    agreement: z.literal(true, { message: 'Centang pernyataan ini sebelum mengirim' }),
    website: z.string().max(200).default(''),
    token: z.string().max(200).default(''),
  })
  .superRefine((value, context) => {
    const issue = (path: (string | number)[], message: string) => context.addIssue({ code: 'custom', path, message });
    if (!GROUPS[value.level].includes(value.group)) issue(['group'], value.level === 'paud' ? 'Pilih kelompok KB, TK A atau TK B' : 'Pilih kelas');
    if (value.registrationType !== 'baru' && value.previousSchool === '') issue(['previousSchool'], 'Tulis nama sekolah sebelumnya');
    const { student, address, guardian, welfare } = value;
    if (student.citizenship === 'WNI' && !/^\d{16}$/.test(student.nik)) issue(['student', 'nik'], 'NIK berisi 16 angka, lihat di KK atau Kartu Identitas Anak');
    if (student.citizenship === 'WNI' && student.nik === student.familyCard) issue(['student', 'familyCard'], 'Nomor KK tertukar dengan NIK; keduanya berbeda');
    if (student.citizenship === 'WNA' && !/^[A-Za-z0-9]{4,30}$/.test(student.nik)) issue(['student', 'nik'], 'Tulis nomor KITAS tanpa spasi');
    if (student.citizenship === 'WNA' && student.country === '') issue(['student', 'country'], 'Tulis nama negara');
    if (isCalendarDate(student.birthDate)) {
      const age = (Date.now() - Date.parse(`${student.birthDate}T00:00:00Z`)) / YEAR_MS;
      const range = AGE_RANGE[value.level];
      if (age < range.min || age > range.max) issue(['student', 'birthDate'], 'Periksa lagi tahun lahir anak');
    }
    if (student.childOrder > student.siblings + 1) issue(['student', 'childOrder'], 'Urutan anak lebih besar dari jumlah saudara ditambah satu');
    if (address.distance === 'lebih' && address.distanceKm === null) issue(['address', 'distanceKm'], 'Tulis jaraknya dalam kilometer');
    if (address.travelHours === 0 && address.travelMinutes === 0) issue(['address', 'travelMinutes'], 'Tulis lama perjalanan ke sekolah');
    if (guardian.name === '' && (guardian.nik || guardian.birthYear !== null || guardian.education || guardian.job || guardian.income)) issue(['guardian', 'name'], 'Tulis nama wali, atau kosongkan semua isian wali');
    if (welfare.kind !== '' && welfare.number === '') issue(['welfare', 'number'], 'Tulis nomor kartu');
  });
export type ApplicationInput = z.input<typeof applicationInputSchema>;
export type ApplicationValues = Omit<z.output<typeof applicationInputSchema>, 'website' | 'token' | 'agreement'>;
export type Parent = ApplicationValues['father'];

// ---------------------------------------------------------------------------
// The documents sent with a registration

export const DOCUMENT_KINDS = ['kk', 'akta', 'foto', 'ijazah', 'transfer'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** How a school asks for a document: it must come with the form, it may follow later, or it is not asked for. */
export const DOCUMENT_MODES = ['required', 'optional', 'off'] as const;
export type DocumentMode = (typeof DOCUMENT_MODES)[number];
export const DOCUMENT_MODE_LABEL: Record<DocumentMode, string> = { required: 'Wajib', optional: 'Boleh menyusul', off: 'Tidak diminta' };

/** A document as the form asks for it. */
export interface DocumentRequirement {
  kind: DocumentKind;
  label: string;
  hint: string;
  required: boolean;
}

/** A document a registration was asked for, kept with it so the committee checks it against what the family saw. */
export interface DocumentRequest {
  kind: DocumentKind;
  required: boolean;
}

const KK = { label: 'Kartu Keluarga', hint: 'Foto atau scan KK yang memuat nama anak.' };
const AKTA = { label: 'Akta kelahiran', hint: 'Foto atau scan akta kelahiran anak.' };
const FOTO = { label: 'Foto anak terbaru', hint: 'Wajah anak terlihat jelas, latar polos.' };
const TRANSFER = { label: 'Bukti transfer biaya pendaftaran', hint: 'Foto atau screenshot bukti transfer.' };

/** What each document is called on each school's form, in the order the form shows them. */
export const DOCUMENT_INFO: Record<Level, Record<DocumentKind, { label: string; hint: string }>> = {
  paud: {
    kk: KK,
    akta: AKTA,
    foto: FOTO,
    ijazah: { label: 'Surat keterangan sekolah asal', hint: 'Untuk pindahan: surat pindah atau surat aktif dari PAUD atau TK asal.' },
    transfer: TRANSFER,
  },
  sd: {
    kk: KK,
    akta: AKTA,
    foto: FOTO,
    ijazah: { label: 'Ijazah, surat kelulusan, atau surat aktif sekolah', hint: 'Dari TK/PAUD asal. Pindahan: surat pindah atau surat aktif dari sekolah asal.' },
    transfer: TRANSFER,
  },
};

/** What each school asks for until the committee changes it. */
export const DEFAULT_DOCUMENT_MODES: Record<Level, Record<DocumentKind, DocumentMode>> = {
  paud: { kk: 'required', akta: 'optional', foto: 'optional', ijazah: 'off', transfer: 'required' },
  sd: { kk: 'required', akta: 'optional', foto: 'off', ijazah: 'required', transfer: 'required' },
};

/** How a school asks for each document: the committee's choice, else the school's default. */
export function documentModes(level: Level, chosen: Partial<Record<DocumentKind, DocumentMode>> | undefined): Record<DocumentKind, DocumentMode> {
  return { ...DEFAULT_DOCUMENT_MODES[level], ...chosen };
}

/** A wave whose registration costs nothing: no fee at all, or a "Pendaftaran" fee of 0. */
export function freeRegistration(wave: Pick<Wave, 'fees'>): boolean {
  return !wave.fees.some((fee) => fee.amount > 0) || wave.fees.some((fee) => /daftar/i.test(fee.label) && fee.amount === 0);
}

/** Whether a wave asks for the transfer proof: the committee's switch, else not when registration is free. */
export function waveAsksTransfer(wave: Pick<Wave, 'fees' | 'transferProof'>): boolean {
  return wave.transferProof ?? !freeRegistration(wave);
}

/**
 * The wave a family registering today pays for: the one running, else the
 * next to start (the form may open before it), else none.
 */
export function registrationWave(waves: readonly Wave[], today: string): Wave | null {
  return currentWave(waves, today) ?? waves.find((wave) => wave.start && wave.start > today) ?? null;
}

/**
 * The documents a school's form asks for today, in order: each the committee
 * did not turn off, and the transfer proof only while the wave being paid
 * for asks for one.
 */
export function documentRequirements(level: Level, settings: Pick<LevelSettings, 'documents' | 'waves'>, today: string): DocumentRequirement[] {
  const modes = documentModes(level, settings.documents);
  const wave = registrationWave(settings.waves, today);
  return DOCUMENT_KINDS.filter((kind) => modes[kind] !== 'off' && (kind !== 'transfer' || !wave || waveAsksTransfer(wave))).map((kind) => ({
    kind,
    ...DOCUMENT_INFO[level][kind],
    required: modes[kind] === 'required',
  }));
}

/** What a registration was asked for; one made before the committee could choose, what its school asked then. */
export function requestedDocuments(application: Pick<Application, 'level' | 'requested'>): DocumentRequirement[] {
  const requested = application.requested ?? DOCUMENT_KINDS.filter((kind) => DEFAULT_DOCUMENT_MODES[application.level][kind] !== 'off').map((kind) => ({ kind, required: DEFAULT_DOCUMENT_MODES[application.level][kind] === 'required' }));
  return requested.map((item) => ({ ...item, ...DOCUMENT_INFO[application.level][item.kind] }));
}

export const DOCUMENT_LABEL: Record<DocumentKind, string> = {
  kk: 'Kartu Keluarga',
  akta: 'Akta kelahiran',
  foto: 'Foto anak',
  ijazah: 'Ijazah / surat keterangan sekolah asal',
  transfer: 'Bukti transfer',
};

/**
 * The largest file accepted per document. The form shrinks phone photos to
 * well under this before sending; the limit is for scanned PDFs.
 */
export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
/** Photos and PDFs only: what a phone camera, a gallery or a scanner gives. */
export const DOCUMENT_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

/** A document kept with a registration: photos are stored as JPEG, scans as the PDF they came in. */
export interface StoredDocument {
  kind: DocumentKind;
  type: 'image/jpeg' | 'application/pdf';
  size: number;
}

/** A registration as the committee sees it. */
export interface Application extends ApplicationValues {
  id: string;
  code: string;
  status: ApplicationStatus;
  note: string;
  documents: StoredDocument[];
  /** What the form asked for when the family sent it; null for registrations made before the committee could choose. */
  requested: DocumentRequest[] | null;
  createdAt: number;
  updatedAt: number;
  revision: number;
}

/** Where the committee opens one of a registration's documents. */
export function documentPath(applicationId: string, kind: DocumentKind, base = '/api/ppdb'): string {
  return `${base}/applications/${encodeURIComponent(applicationId)}/documents/${kind}`;
}

/** A row in the committee's list: enough to find and sort a registration. */
export interface ApplicationSummary {
  id: string;
  code: string;
  level: Level;
  group: string;
  status: ApplicationStatus;
  name: string;
  phone: string;
  createdAt: number;
}

export const applicationQuerySchema = z.object({
  level: z.enum(LEVELS).optional(),
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type ApplicationQuery = z.infer<typeof applicationQuerySchema>;

export const exportQuerySchema = applicationQuerySchema.omit({ page: true, limit: true }).extend({ format: z.enum(['csv', 'xlsx']).default('xlsx') });

export interface ApplicationPage {
  items: ApplicationSummary[];
  total: number;
  page: number;
  limit: number;
  /** Registrations per level and status, for the counters above the list. */
  counts: Record<Level, Record<ApplicationStatus, number>>;
}

export const reviewSchema = z.object({
  status: z.enum(STATUSES),
  note: z.string().trim().max(1000).default(''),
  revision: z.number().int().min(1),
});

// ---------------------------------------------------------------------------
// The announcement and the committee's settings

const text = (max: number) => z.string().trim().max(max, `Paling banyak ${max} huruf`).default('');
const lines = (max: number, label: string) => z.array(z.string().trim().min(1).max(300, 'Paling banyak 300 huruf')).max(max, `Paling banyak ${max} ${label}`).default([]);
const dateOrBlank = z.string().trim().refine((value) => value === '' || isCalendarDate(value), 'Tanggal tidak valid').default('');
const groupLink = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === '' || /^https:\/\/\S+$/.test(value), 'Tulis alamat lengkap yang diawali https://')
  .default('');

/** One registration wave: its dates (an empty end runs until the committee closes it) and what a family pays in it. */
export const waveSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama gelombang wajib diisi').max(60),
    start: dateOrBlank,
    end: dateOrBlank,
    fees: z
      .array(z.object({ label: z.string().trim().min(1, 'Nama biaya wajib diisi').max(80), amount: z.number().int().min(0).max(100_000_000) }))
      .max(10, 'Paling banyak 10 biaya')
      .default([]),
    /** Whether families in this wave upload a transfer proof; unset follows the fees (none when registration is free). */
    transferProof: z.boolean().optional(),
  })
  .refine((wave) => !wave.start || !wave.end || wave.end >= wave.start, { message: 'Tanggal selesai tidak boleh sebelum tanggal mulai', path: ['end'] });
export type Wave = z.infer<typeof waveSchema>;

/** A school's announcement and form: everything here but the last two shows on the public page. */
export const levelSettingsSchema = z.object({
  open: z.boolean().default(false),
  intro: text(600),
  waves: z.array(waveSchema).max(6, 'Paling banyak 6 gelombang').default([]),
  payment: z.object({ bank: text(60), number: text(40), holder: text(120) }).default({ bank: '', number: '', holder: '' }),
  online: lines(10, 'langkah'),
  offline: lines(10, 'langkah'),
  requirements: lines(10, 'syarat'),
  /** How the form asks for each document; a document left out follows the school's default. */
  documents: z.partialRecord(z.enum(DOCUMENT_KINDS), z.enum(DOCUMENT_MODES)).default(() => ({})),
  hours: text(160),
  contacts: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Nama wajib diisi').max(80),
        phone: z
          .string()
          .trim()
          .transform(normalizePhone)
          .refine((value) => /^62\d{8,13}$/.test(value), 'Tulis nomor HP, misalnya 081234567890'),
      }),
    )
    .max(5, 'Paling banyak 5 kontak')
    .default([]),
  /** Shown once registered: what to do next. */
  nextSteps: z.string().trim().max(2000).default(''),
  /** Shown once registered: the parents' WhatsApp group. */
  groupLink,
});
export type LevelSettings = z.infer<typeof levelSettingsSchema>;

export const ppdbSettingsSchema = z.object({
  /** The season, "2026/2027": registrations are numbered and checked for repeats per season. */
  academicYear: z
    .string()
    .trim()
    .max(20)
    .refine((value) => value === '' || (/^\d{4}\/\d{4}$/.test(value) && Number(value.slice(5)) === Number(value.slice(0, 4)) + 1), 'Tulis dua tahun berurutan, seperti 2026/2027')
    .default(''),
  // Factories, not values: Zod copies a default only one level deep, so a shared one would carry one school's edits into the next.
  levels: z
    .object({ sd: levelSettingsSchema.default(() => levelSettingsSchema.parse({})), paud: levelSettingsSchema.default(() => levelSettingsSchema.parse({})) })
    .default(() => ({ sd: levelSettingsSchema.parse({}), paud: levelSettingsSchema.parse({}) })),
});
export type PpdbSettings = z.infer<typeof ppdbSettingsSchema>;

/**
 * The year a registration's number and repeat check count toward: the first
 * year of the season the committee set ("2026/2027" gives 2026), so a season
 * that runs past New Year keeps one numbering; without a season, the calendar
 * year in the school's time zone (WIB).
 */
export function registrationSeason(academicYear: string, now: number): number {
  const start = /^(\d{4})\//.exec(academicYear)?.[1];
  return start ? Number(start) : new Date(now + 7 * 60 * 60 * 1000).getUTCFullYear();
}

export const ppdbSettingsUpdateSchema = z.object({ settings: ppdbSettingsSchema, revision: z.number().int().min(0) });

export interface PpdbSettingsRecord {
  settings: PpdbSettings;
  /** 0 until first saved. */
  revision: number;
  updatedAt: number | null;
}

/** A school's announcement as the public page reads it. */
export type PublicLevel = Omit<LevelSettings, 'nextSteps' | 'groupLink'>;

/** What the public PPDB page and form read before they show. */
export interface PpdbForm {
  academicYear: string;
  levels: Record<Level, PublicLevel>;
  /** Signs when the form was opened; empty while both schools are closed. */
  token: string;
}

/** What an applicant sees once registered. */
export interface Receipt {
  code: string;
  level: Level;
  group: string;
  name: string;
  createdAt: number;
  nextSteps: string;
  groupLink: string;
  /** Who confirms the registration on WhatsApp: the school's first PPDB contact. */
  confirm: { name: string; phone: string } | null;
}

export function emptyPpdbSettings(): PpdbSettings {
  return ppdbSettingsSchema.parse({});
}

/** The wave running on a day (YYYY-MM-DD, the school's date): started, and not yet ended. */
export function currentWave(waves: readonly Wave[], today: string): Wave | null {
  return waves.find((wave) => (!wave.start || wave.start <= today) && (!wave.end || wave.end >= today)) ?? null;
}

/** 250000 → Rp250.000, as Indonesian price lists write it. */
export function rupiah(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

/** 6281234567890 → 0812-3456-7890, the way a number is read out locally. */
export function phoneDisplay(phone: string): string {
  const local = phone.startsWith('62') ? `0${phone.slice(2)}` : phone;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3');
}

/** Today in the school's time zone (WIB), YYYY-MM-DD. */
export function schoolToday(now = Date.now()): string {
  return new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Reading a registration back: the committee's page and the downloads

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** 2026-08-17 → 17 Agustus 2026. */
export function dateLong(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number);
  return `${day} ${MONTHS[month! - 1]} ${year}`;
}
const orDash = (value: string | number | null | undefined) => (value === null || value === undefined || value === '' ? '–' : String(value));
const unit = (value: number | null, suffix: string) => (value === null ? '–' : `${value} ${suffix}`);
const travel = (a: ApplicationValues) => [a.address.travelHours ? `${a.address.travelHours} jam` : '', a.address.travelMinutes ? `${a.address.travelMinutes} menit` : ''].filter(Boolean).join(' ') || '–';
const distance = (a: ApplicationValues) => (a.address.distance === 'lebih' ? `${a.address.distanceKm ?? '–'} km` : DISTANCE_LABEL.kurang);
const fullAddress = (a: ApplicationValues) =>
  [a.address.street, `RT ${a.address.rt}/RW ${a.address.rw}`, a.address.hamlet && `Dusun ${a.address.hamlet}`, a.address.village, `Kec. ${a.address.district}`, a.address.postalCode].filter(Boolean).join(', ');
const citizenship = (a: ApplicationValues) => (a.student.citizenship === 'WNA' ? `Asing (${a.student.country})` : CITIZENSHIP_LABEL.WNI);
const achievement = (item: ApplicationValues['achievements'][number]) =>
  `${item.name} (${item.kind}, ${item.level}, ${item.year}${item.rank ? `, peringkat ${item.rank}` : ''}${item.organizer ? `, ${item.organizer}` : ''})`;
const scholarship = (item: ApplicationValues['scholarships'][number]) =>
  `${item.kind}${item.note ? `: ${item.note}` : ''} (${item.startYear}${item.endYear && item.endYear !== item.startYear ? `–${item.endYear}` : ''})`;

type Row = readonly [string, string];
export interface ApplicationSection {
  title: string;
  rows: readonly Row[];
}

function parentRows(parent: Parent | ApplicationValues['guardian']): Row[] {
  return [
    ['Nama', orDash(parent.name)],
    ['NIK', orDash(parent.nik)],
    ['Tahun lahir', orDash(parent.birthYear)],
    ['Pendidikan', orDash(parent.education)],
    ['Pekerjaan', orDash(parent.job)],
    ['Penghasilan bulanan', orDash(parent.income)],
    ...('specialNeeds' in parent ? [['Berkebutuhan khusus', parent.specialNeeds.join(', ')] as Row] : []),
  ];
}

/** A registration in the F-PD's order, section by section, as the committee reads it. */
export function applicationSections(a: ApplicationValues): ApplicationSection[] {
  const sections: ApplicationSection[] = [
    {
      title: 'Pendaftaran',
      rows: [
        ['Jenjang', LEVEL_NAME[a.level]],
        ['Kelas atau kelompok', a.group],
        ['Jenis pendaftaran', REGISTRATION_TYPE_LABEL[a.registrationType]],
        ['Sekolah asal', orDash(a.previousSchool)],
      ],
    },
    {
      title: 'Data pribadi',
      rows: [
        ['Nama lengkap', a.student.name],
        ['Jenis kelamin', GENDER_LABEL[a.student.gender]],
        ['NISN', orDash(a.student.nisn)],
        [a.student.citizenship === 'WNA' ? 'No. KITAS' : 'NIK', a.student.nik],
        ['No. KK', a.student.familyCard],
        ['Tempat, tanggal lahir', `${a.student.birthPlace}, ${dateLong(a.student.birthDate)}`],
        ['No. registrasi akta lahir', orDash(a.student.birthCertificate)],
        ['Agama', a.student.religion],
        ['Kewarganegaraan', citizenship(a)],
        ['Berkebutuhan khusus', a.student.specialNeeds.join(', ')],
        ['Anak ke-', String(a.student.childOrder)],
        ['Jumlah saudara kandung', String(a.student.siblings)],
        ['Punya KIP', a.student.kip === 'ya' ? 'Ya' : 'Tidak'],
      ],
    },
    {
      title: 'Tempat tinggal',
      rows: [
        ['Alamat', fullAddress(a)],
        ['Tempat tinggal', a.address.residence],
        ['Moda transportasi', a.address.transport],
        ['Jarak ke sekolah', distance(a)],
        ['Waktu tempuh', travel(a)],
      ],
    },
    {
      title: 'Data periodik',
      rows: [
        ['Tinggi badan', unit(a.periodic.height, 'cm')],
        ['Berat badan', unit(a.periodic.weight, 'kg')],
        ['Lingkar kepala', unit(a.periodic.head, 'cm')],
      ],
    },
    { title: 'Ayah kandung', rows: parentRows(a.father) },
    { title: 'Ibu kandung', rows: parentRows(a.mother) },
  ];
  if (a.guardian.name) sections.push({ title: 'Wali', rows: parentRows(a.guardian) });
  sections.push({
    title: 'Kontak',
    rows: [
      ['Nomor HP', phoneDisplay(a.contact.phone)],
      ['Telepon rumah', orDash(a.contact.homePhone)],
      ['Email', orDash(a.contact.email)],
    ],
  });
  if (a.achievements.length) sections.push({ title: 'Prestasi', rows: a.achievements.map((item, index) => [`Prestasi ${index + 1}`, achievement(item)] as Row) });
  if (a.scholarships.length) sections.push({ title: 'Beasiswa', rows: a.scholarships.map((item, index) => [`Beasiswa ${index + 1}`, scholarship(item)] as Row) });
  if (a.welfare.kind) {
    sections.push({
      title: 'Kesejahteraan',
      rows: [
        ['Jenis kartu', a.welfare.kind],
        ['Nomor kartu', a.welfare.number],
        ['Nama di kartu', orDash(a.welfare.nameOnCard)],
      ],
    });
  }
  return sections;
}

/** The columns of the CSV and Excel exports, in order: one row per registration, fixed columns whatever was filled. */
export const EXPORT_COLUMNS: readonly { header: string; value: (application: Application) => string }[] = [
  { header: 'No. pendaftaran', value: (a) => a.code },
  // The school's own date (WIB), not UTC: a registration at 06.00 WIB belongs to that day.
  { header: 'Tanggal daftar', value: (a) => new Date(a.createdAt + 7 * 60 * 60 * 1000).toISOString().slice(0, 10) },
  { header: 'Jenjang', value: (a) => LEVEL_LABEL[a.level] },
  { header: 'Kelas/kelompok', value: (a) => a.group },
  { header: 'Jenis pendaftaran', value: (a) => REGISTRATION_TYPE_LABEL[a.registrationType] },
  { header: 'Sekolah asal', value: (a) => a.previousSchool },
  { header: 'Status', value: (a) => STATUS_LABEL[a.status] },
  { header: 'Nama lengkap', value: (a) => a.student.name },
  { header: 'Jenis kelamin', value: (a) => a.student.gender },
  { header: 'NISN', value: (a) => a.student.nisn },
  { header: 'NIK/KITAS', value: (a) => a.student.nik },
  { header: 'No. KK', value: (a) => a.student.familyCard },
  { header: 'Tempat lahir', value: (a) => a.student.birthPlace },
  { header: 'Tanggal lahir', value: (a) => a.student.birthDate },
  { header: 'No. registrasi akta lahir', value: (a) => a.student.birthCertificate },
  { header: 'Agama', value: (a) => a.student.religion },
  { header: 'Kewarganegaraan', value: (a) => (a.student.citizenship === 'WNA' ? `WNA (${a.student.country})` : 'WNI') },
  { header: 'Berkebutuhan khusus', value: (a) => a.student.specialNeeds.join(', ') },
  { header: 'Anak ke-', value: (a) => String(a.student.childOrder) },
  { header: 'Jumlah saudara kandung', value: (a) => String(a.student.siblings) },
  { header: 'Punya KIP', value: (a) => (a.student.kip === 'ya' ? 'Ya' : 'Tidak') },
  { header: 'Alamat jalan', value: (a) => a.address.street },
  { header: 'RT', value: (a) => a.address.rt },
  { header: 'RW', value: (a) => a.address.rw },
  { header: 'Dusun', value: (a) => a.address.hamlet },
  { header: 'Desa/kelurahan', value: (a) => a.address.village },
  { header: 'Kecamatan', value: (a) => a.address.district },
  { header: 'Kode pos', value: (a) => a.address.postalCode },
  { header: 'Tempat tinggal', value: (a) => a.address.residence },
  { header: 'Moda transportasi', value: (a) => a.address.transport },
  { header: 'Jarak ke sekolah (km)', value: (a) => (a.address.distance === 'lebih' ? String(a.address.distanceKm ?? '') : '<1') },
  { header: 'Waktu tempuh (menit)', value: (a) => String(a.address.travelHours * 60 + a.address.travelMinutes) },
  { header: 'Tinggi badan (cm)', value: (a) => orBlank(a.periodic.height) },
  { header: 'Berat badan (kg)', value: (a) => orBlank(a.periodic.weight) },
  { header: 'Lingkar kepala (cm)', value: (a) => orBlank(a.periodic.head) },
  ...(['father', 'mother', 'guardian'] as const).flatMap((who) => {
    const label = { father: 'ayah', mother: 'ibu', guardian: 'wali' }[who];
    const columns: { header: string; value: (a: Application) => string }[] = [
      { header: `Nama ${label}`, value: (a) => a[who].name },
      { header: `NIK ${label}`, value: (a) => a[who].nik },
      { header: `Tahun lahir ${label}`, value: (a) => orBlank(a[who].birthYear) },
      { header: `Pendidikan ${label}`, value: (a) => a[who].education },
      { header: `Pekerjaan ${label}`, value: (a) => a[who].job },
      { header: `Penghasilan ${label}`, value: (a) => a[who].income },
    ];
    if (who !== 'guardian') columns.push({ header: `Berkebutuhan khusus ${label}`, value: (a) => a[who].specialNeeds.join(', ') });
    return columns;
  }),
  { header: 'Nomor HP', value: (a) => a.contact.phone },
  { header: 'Telepon rumah', value: (a) => a.contact.homePhone },
  { header: 'Email', value: (a) => a.contact.email },
  { header: 'Prestasi', value: (a) => a.achievements.map(achievement).join('; ') },
  { header: 'Beasiswa', value: (a) => a.scholarships.map(scholarship).join('; ') },
  { header: 'Kartu kesejahteraan', value: (a) => (a.welfare.kind ? `${a.welfare.kind} ${a.welfare.number}${a.welfare.nameOnCard ? ` a.n. ${a.welfare.nameOnCard}` : ''}` : '') },
  { header: 'Berkas diunggah', value: (a) => a.documents.map((item) => DOCUMENT_LABEL[item.kind]).join(', ') },
  { header: 'Catatan panitia', value: (a) => a.note },
];

function orBlank(value: number | null): string {
  return value === null ? '' : String(value);
}
