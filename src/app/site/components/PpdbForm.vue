<script setup lang="ts">
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, FileText, LoaderCircle, MessageCircle, Plus, Upload, Users, X } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, toRaw, watch } from 'vue';
import {
  ACHIEVEMENT_KINDS,
  ACHIEVEMENT_LEVELS,
  applicationInputSchema,
  applicationSections,
  CITIZENSHIP_LABEL,
  CITIZENSHIPS,
  DISTANCE_LABEL,
  DISTANCES,
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_BYTES,
  documentRequirements,
  EDUCATION,
  fileSize,
  GENDER_LABEL,
  GENDERS,
  GROUP_HINT,
  GROUPS,
  INCOMES,
  JOBS,
  LEVEL_NAME,
  MIN_FILL_MS,
  phoneDisplay,
  REGISTRATION_TYPE_LABEL,
  REGISTRATION_TYPES,
  RELIGIONS,
  RESIDENCES,
  SCHOLARSHIP_KINDS,
  schoolToday,
  shrinkPhoto,
  SPECIAL_NEEDS,
  TRANSPORTS,
  WELFARE_KINDS,
  type ApplicationInput,
  type ApplicationValues,
  type DocumentKind,
  type Level,
  type PpdbForm,
  type PpdbFormClient,
  type Receipt,
} from '../../../features/ppdb/web';
import { whatsappLink } from '../site';

/**
 * One school's online registration, step by step in the order of the
 * Dapodik student form (F-PD): registration, the child, where the family
 * lives, parents and guardian, contact and the optional extras, the
 * documents the school asks for, then a last look before sending. Each step
 * is checked with the server's own rules before moving on; a refused send
 * keeps everything typed and picked. The typed draft survives a reload of
 * the tab (picked files cannot be kept), and is cleared once sent.
 */
const props = defineProps<{
  level: Level;
  form: PpdbForm;
  client: PpdbFormClient;
  /** Fetches a fresh form token; null when the form could not be opened. */
  refresh: () => Promise<PpdbForm | null>;
}>();

const blankParent = () => ({ name: '', nik: '', birthYear: '', education: '', job: '', income: '', specialNeeds: ['Tidak'] as string[] });
const blankAchievement = () => ({ kind: '', level: '', name: '', year: '', organizer: '', rank: '' });
const blankScholarship = () => ({ kind: '', note: '', startYear: '', endYear: '' });
const blankStudent = () => ({
  name: '',
  gender: '',
  nisn: '',
  citizenship: 'WNI',
  country: '',
  nik: '',
  familyCard: '',
  birthPlace: '',
  birthDate: '',
  birthCertificate: '',
  religion: 'Islam',
  specialNeeds: ['Tidak'] as string[],
  childOrder: '',
  siblings: '',
  kip: '',
});
function blank() {
  return {
    level: props.level as string,
    group: '',
    registrationType: 'baru',
    previousSchool: '',
    student: blankStudent(),
    address: { street: '', rt: '', rw: '', hamlet: '', village: '', district: '', postalCode: '', residence: 'Bersama orang tua', transport: '', distance: '', distanceKm: '', travelHours: '0', travelMinutes: '' },
    periodic: { height: '', weight: '', head: '' },
    father: blankParent(),
    mother: blankParent(),
    guardian: { name: '', nik: '', birthYear: '', education: '', job: '', income: '' },
    contact: { phone: '', homePhone: '', email: '' },
    achievements: [] as ReturnType<typeof blankAchievement>[],
    scholarships: [] as ReturnType<typeof blankScholarship>[],
    welfare: { kind: '', number: '', nameOnCard: '' },
    agreement: false,
  };
}
type Values = ReturnType<typeof blank>;
const values = reactive<Values>(blank());
// People never see this field; form-filling scripts do, and fill it.
const website = ref('');
const errors = ref<Record<string, string>>({});
const notice = ref<string | null>(null);
const sending = ref(false);
const receipt = ref<Receipt | null>(null);
const touched = ref(false);
const root = ref<HTMLElement | null>(null);
const guardianOpen = ref(false);
const welfareOpen = ref(false);

// ---------------------------------------------------------------------------
// Steps and their fields

const STEPS = [
  { title: 'Pendaftaran', keys: ['level', 'group', 'registrationType', 'previousSchool'] },
  { title: 'Data anak', keys: ['student', 'periodic'] },
  { title: 'Tempat tinggal', keys: ['address'] },
  { title: 'Orang tua', keys: ['father', 'mother', 'guardian'] },
  { title: 'Kontak', keys: ['contact', 'achievements', 'scholarships', 'welfare'] },
  { title: 'Berkas', keys: ['documents'] },
  { title: 'Kirim', keys: ['agreement'] },
] as const;
const step = ref(0);
const reached = ref(0);

interface Field {
  path: string;
  label: string;
  kind?: 'text' | 'select' | 'radio' | 'date' | 'needs';
  options?: readonly string[];
  labels?: Record<string, string>;
  hint?: string;
  wide?: boolean;
  max?: number;
  mode?: 'numeric' | 'tel' | 'email' | 'text';
  type?: 'tel' | 'email';
  placeholder?: string;
  autocomplete?: string;
  short?: boolean;
}
interface Group {
  title: string;
  note?: string;
  fields: Field[];
  remove?: () => void;
}

const thisYear = new Date().getFullYear();
const num = (path: string, label: string, extra: Partial<Field> = {}): Field => ({ path, label, mode: 'numeric', short: true, ...extra });
const parentFields = (key: 'father' | 'mother', label: string): Field[] => [
  { path: `${key}.name`, label: `Nama ${label} kandung`, wide: true, max: 120, autocomplete: 'off' },
  num(`${key}.nik`, `NIK ${label}`, { max: 16, hint: 'Boleh dikosongkan; 16 angka di KTP atau KK.', short: false }),
  num(`${key}.birthYear`, 'Tahun lahir', { max: 4, placeholder: '1985' }),
  { path: `${key}.education`, label: 'Pendidikan terakhir', kind: 'select', options: EDUCATION },
  { path: `${key}.job`, label: 'Pekerjaan', kind: 'select', options: JOBS },
  { path: `${key}.income`, label: 'Penghasilan per bulan', kind: 'select', options: INCOMES },
  { path: `${key}.specialNeeds`, label: 'Berkebutuhan khusus', kind: 'needs', wide: true },
];

const groups = computed<Group[]>(() => {
  const level = values.level as Level;
  switch (step.value) {
    case 0:
      return [
        {
          title: 'Jenis pendaftaran',
          fields: [
            { path: 'registrationType', label: 'Mendaftar sebagai', kind: 'radio', options: REGISTRATION_TYPES, labels: REGISTRATION_TYPE_LABEL, wide: true },
            ...(values.registrationType !== 'baru'
              ? [{ path: 'previousSchool', label: 'Sekolah sebelumnya', wide: true, max: 120, placeholder: level === 'paud' ? 'Nama KB / TK sebelumnya' : 'Nama SD / MI sebelumnya' }]
              : level === 'sd'
                ? [{ path: 'previousSchool', label: 'Asal TK / RA', wide: true, max: 120, hint: 'Boleh dikosongkan.' }]
                : []),
          ],
        },
      ];
    case 1:
      return [
        {
          title: 'Identitas anak',
          fields: [
            { path: 'student.name', label: 'Nama lengkap', wide: true, max: 120, autocomplete: 'off', hint: 'Sesuai akta kelahiran.' },
            { path: 'student.gender', label: 'Jenis kelamin', kind: 'radio', options: GENDERS, labels: GENDER_LABEL },
            { path: 'student.religion', label: 'Agama', kind: 'select', options: RELIGIONS },
            { path: 'student.birthPlace', label: 'Tempat lahir', max: 80 },
            { path: 'student.birthDate', label: 'Tanggal lahir', kind: 'date' },
            { path: 'student.citizenship', label: 'Kewarganegaraan', kind: 'radio', options: CITIZENSHIPS, labels: CITIZENSHIP_LABEL, wide: values.student.citizenship !== 'WNA' },
            ...(values.student.citizenship === 'WNA' ? [{ path: 'student.country', label: 'Nama negara', max: 80 }] : []),
            values.student.citizenship === 'WNA'
              ? { path: 'student.nik', label: 'Nomor KITAS', max: 30, autocomplete: 'off' }
              : num('student.nik', 'NIK anak', { max: 16, hint: '16 angka, ada di KK.', short: false }),
            num('student.familyCard', 'Nomor KK', { max: 16, hint: '16 angka di bagian atas Kartu Keluarga.', short: false }),
            { path: 'student.birthCertificate', label: 'No. registrasi akta lahir', max: 60, autocomplete: 'off', hint: 'Boleh dikosongkan.' },
            num('student.nisn', 'NISN', { max: 10, hint: level === 'paud' ? 'Kosongkan bila belum punya.' : 'Kosongkan bila belum punya; ada di rapor.', short: false }),
            num('student.childOrder', 'Anak ke-', { max: 2 }),
            num('student.siblings', 'Jumlah saudara kandung', { max: 2 }),
            { path: 'student.kip', label: 'Punya Kartu Indonesia Pintar (KIP)?', kind: 'radio', options: ['tidak', 'ya'], labels: { tidak: 'Tidak', ya: 'Ya' }, wide: true },
            { path: 'student.specialNeeds', label: 'Berkebutuhan khusus', kind: 'needs', wide: true },
          ],
        },
        {
          title: 'Data periodik',
          note: 'Boleh dikosongkan bila belum diukur.',
          fields: [num('periodic.height', 'Tinggi badan (cm)', { max: 3 }), num('periodic.weight', 'Berat badan (kg)', { max: 3 }), num('periodic.head', 'Lingkar kepala (cm)', { max: 2 })],
        },
      ];
    case 2:
      return [
        {
          title: 'Alamat sesuai KK',
          fields: [
            { path: 'address.street', label: 'Alamat jalan', wide: true, max: 200, autocomplete: 'address-line1', placeholder: 'Jl. Raya Bululawang No. 10' },
            num('address.rt', 'RT', { max: 3, placeholder: '005' }),
            num('address.rw', 'RW', { max: 3, placeholder: '002' }),
            { path: 'address.hamlet', label: 'Dusun', max: 80, hint: 'Boleh dikosongkan.' },
            { path: 'address.village', label: 'Desa / kelurahan', max: 80 },
            { path: 'address.district', label: 'Kecamatan', max: 80 },
            num('address.postalCode', 'Kode pos', { max: 5, autocomplete: 'postal-code' }),
          ],
        },
        {
          title: 'Perjalanan ke sekolah',
          fields: [
            { path: 'address.residence', label: 'Tempat tinggal', kind: 'select', options: RESIDENCES },
            { path: 'address.transport', label: 'Moda transportasi', kind: 'select', options: TRANSPORTS },
            { path: 'address.distance', label: 'Jarak rumah ke sekolah', kind: 'radio', options: DISTANCES, labels: DISTANCE_LABEL, wide: values.address.distance !== 'lebih' },
            ...(values.address.distance === 'lebih' ? [num('address.distanceKm', 'Jarak (km)', { max: 3 })] : []),
            num('address.travelHours', 'Waktu tempuh (jam)', { max: 2 }),
            num('address.travelMinutes', 'Waktu tempuh (menit)', { max: 2 }),
          ],
        },
      ];
    case 3:
      return [
        { title: 'Ayah kandung', fields: parentFields('father', 'ayah') },
        { title: 'Ibu kandung', fields: parentFields('mother', 'ibu') },
        ...(guardianOpen.value
          ? [
              {
                title: 'Wali',
                note: 'Bila anak diasuh oleh wali selain orang tua.',
                remove: closeGuardian,
                fields: [
                  { path: 'guardian.name', label: 'Nama wali', wide: true, max: 120 },
                  num('guardian.nik', 'NIK wali', { max: 16, short: false, hint: 'Boleh dikosongkan.' }),
                  num('guardian.birthYear', 'Tahun lahir', { max: 4 }),
                  { path: 'guardian.education', label: 'Pendidikan terakhir', kind: 'select', options: EDUCATION },
                  { path: 'guardian.job', label: 'Pekerjaan', kind: 'select', options: JOBS },
                  { path: 'guardian.income', label: 'Penghasilan per bulan', kind: 'select', options: INCOMES, wide: true },
                ] as Field[],
              },
            ]
          : []),
      ];
    case 4:
      return [
        {
          title: 'Kontak orang tua',
          fields: [
            { path: 'contact.phone', label: 'Nomor HP / WhatsApp', mode: 'tel', type: 'tel', max: 20, autocomplete: 'tel', placeholder: '0812 3456 7890', hint: 'Panitia menghubungi lewat nomor ini.' },
            { path: 'contact.homePhone', label: 'Telepon rumah', mode: 'tel', type: 'tel', max: 20, hint: 'Boleh dikosongkan.' },
            { path: 'contact.email', label: 'Email', mode: 'email', type: 'email', max: 120, autocomplete: 'email', wide: true, hint: 'Boleh dikosongkan.' },
          ],
        },
        ...values.achievements.map((_, index) => ({
          title: `Prestasi ${index + 1}`,
          remove: () => values.achievements.splice(index, 1),
          fields: [
            { path: `achievements.${index}.name`, label: 'Nama lomba atau prestasi', wide: true, max: 160 },
            { path: `achievements.${index}.kind`, label: 'Jenis', kind: 'select', options: ACHIEVEMENT_KINDS },
            { path: `achievements.${index}.level`, label: 'Tingkat', kind: 'select', options: ACHIEVEMENT_LEVELS },
            num(`achievements.${index}.year`, 'Tahun', { max: 4 }),
            num(`achievements.${index}.rank`, 'Peringkat', { max: 3, hint: 'Boleh dikosongkan.' }),
            { path: `achievements.${index}.organizer`, label: 'Penyelenggara', wide: true, max: 160, hint: 'Boleh dikosongkan.' },
          ] as Field[],
        })),
        ...values.scholarships.map((_, index) => ({
          title: `Beasiswa ${index + 1}`,
          remove: () => values.scholarships.splice(index, 1),
          fields: [
            { path: `scholarships.${index}.kind`, label: 'Jenis beasiswa', kind: 'select', options: SCHOLARSHIP_KINDS },
            { path: `scholarships.${index}.note`, label: 'Keterangan', max: 200, hint: 'Boleh dikosongkan.' },
            num(`scholarships.${index}.startYear`, 'Tahun mulai', { max: 4 }),
            num(`scholarships.${index}.endYear`, 'Tahun selesai', { max: 4, hint: 'Boleh dikosongkan.' }),
          ] as Field[],
        })),
        ...(welfareOpen.value
          ? [
              {
                title: 'Kartu kesejahteraan',
                remove: closeWelfare,
                fields: [
                  { path: 'welfare.kind', label: 'Jenis kartu', kind: 'select', options: WELFARE_KINDS },
                  { path: 'welfare.number', label: 'Nomor kartu', max: 40, autocomplete: 'off' },
                  { path: 'welfare.nameOnCard', label: 'Nama di kartu', wide: true, max: 120 },
                ] as Field[],
              },
            ]
          : []),
      ];
    default:
      return [];
  }
});

function closeGuardian(): void {
  guardianOpen.value = false;
  Object.assign(values.guardian, blank().guardian);
}
function closeWelfare(): void {
  welfareOpen.value = false;
  Object.assign(values.welfare, blank().welfare);
}

// ---------------------------------------------------------------------------
// Values by path

type Bag = Record<string, unknown>;
function get(path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => (value as Bag | undefined)?.[key], values);
}
function set(path: string, value: unknown): void {
  const keys = path.split('.');
  const last = keys.pop()!;
  const target = keys.reduce<unknown>((bag, key) => (bag as Bag)[key], values) as Bag;
  target[last] = value;
  clear(path);
}
const text = (path: string) => String(get(path) ?? '');
const needs = (path: string) => (get(path) as string[] | undefined) ?? [];
const needsOpen = reactive<Record<string, boolean>>({});
function setNeeds(path: string, any: boolean): void {
  needsOpen[path] = any;
  set(path, any ? [] : ['Tidak']);
}
function toggleNeed(path: string, option: string, on: boolean): void {
  const list = needs(path).filter((item) => item !== 'Tidak' && item !== option);
  set(path, on ? [...list, option] : list);
}
const NEED_OPTIONS = SPECIAL_NEEDS.filter((option) => option !== 'Tidak');

const id = (path: string) => `pf-${path.replace(/\./g, '-')}`;
const err = (path: string) => errors.value[path];

/** The notices that only point at the red marks: they go once the last mark is fixed. */
const FIX_HERE = 'Ada isian di langkah ini yang perlu diperbaiki.';
const FIX_MARKED = 'Ada isian yang perlu diperbaiki. Lihat tanda merah.';

function clear(path: string): void {
  touched.value = true;
  if (errors.value[path]) {
    const next = { ...errors.value };
    delete next[path];
    errors.value = next;
    if (Object.keys(next).length === 0 && (notice.value === FIX_HERE || notice.value === FIX_MARKED)) notice.value = null;
  }
}

// ---------------------------------------------------------------------------
// Documents

interface Picked {
  file: File;
  /** An object URL for photos; null for PDFs. */
  preview: string | null;
}
const DOCUMENT_STEP = STEPS.findIndex((item) => item.title === 'Berkas');
// What this school asks for today: the committee's choice, and no transfer proof in a free wave.
const requirements = computed(() => {
  const level = values.level as Level;
  return documentRequirements(level, props.form.levels[level], schoolToday());
});
const asksTransfer = computed(() => requirements.value.some((requirement) => requirement.kind === 'transfer'));
const picked = reactive<Partial<Record<DocumentKind, Picked>>>({});
const preparing = reactive<Partial<Record<DocumentKind, boolean>>>({});
const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

function drop(kind: DocumentKind): void {
  const current = picked[kind];
  if (current?.preview) URL.revokeObjectURL(current.preview);
  delete picked[kind];
}

async function choose(kind: DocumentKind, event: Event): Promise<void> {
  const field = event.target as HTMLInputElement;
  const chosen = field.files?.[0];
  // The same file picked again after Hapus must fire change once more.
  field.value = '';
  if (!chosen) return;
  touched.value = true;
  clear(`documents.${kind}`);
  preparing[kind] = true;
  try {
    const file = isPdf(chosen) ? chosen : await shrinkPhoto(chosen);
    const problem = documentProblem(file);
    if (problem) {
      errors.value = { ...errors.value, [`documents.${kind}`]: problem };
      return;
    }
    drop(kind);
    picked[kind] = { file, preview: isPdf(file) ? null : URL.createObjectURL(file) };
  } finally {
    preparing[kind] = false;
  }
}

function documentProblem(file: File): string | null {
  if (!isPdf(file) && !/^image\/(jpeg|png|webp)$/.test(file.type)) return 'Kirim foto (JPG atau PNG) atau file PDF';
  if (file.size > DOCUMENT_MAX_BYTES) return `Ukuran file paling besar ${DOCUMENT_MAX_BYTES / 1024 / 1024} MB; ${isPdf(file) ? 'kecilkan PDF-nya atau kirim foto' : 'pilih foto lain'}.`;
  return null;
}

/** What is missing or wrong in the documents, keyed like the server's messages. */
function documentIssues(): Record<string, string> {
  const found: Record<string, string> = {};
  for (const requirement of requirements.value) {
    const item = picked[requirement.kind];
    if (!item) {
      if (requirement.required) found[`documents.${requirement.kind}`] = 'Berkas ini wajib diunggah';
      continue;
    }
    const problem = documentProblem(item.file);
    if (problem) found[`documents.${requirement.kind}`] = problem;
  }
  return found;
}

const pickedList = computed(() => requirements.value.filter((requirement) => picked[requirement.kind]));
const pickedBytes = computed(() => pickedList.value.reduce((sum, requirement) => sum + (picked[requirement.kind]?.file.size ?? 0), 0));
// The account shows beside the transfer proof, and only while one is asked for.
const levelPayment = computed(() => {
  const own = props.form.levels[values.level as Level]?.payment;
  return asksTransfer.value && own?.number ? own : null;
});
const accountCopied = ref(false);
async function copyAccount(): Promise<void> {
  if (!levelPayment.value) return;
  try {
    await navigator.clipboard.writeText(levelPayment.value.number.replace(/\s/g, ''));
    accountCopied.value = true;
    setTimeout(() => (accountCopied.value = false), 2000);
  } catch {
    // Without clipboard access the number stays on screen to copy by hand.
  }
}

watch(
  () => props.level,
  (level) => {
    if (values.level !== level) {
      values.level = level;
      values.group = '';
    }
  },
);

// ---------------------------------------------------------------------------
// Checking

/** A complete, valid registration, used to check one step on its own: the steps not being checked borrow from it. */
const SAMPLE: Values = {
  ...blank(),
  level: 'paud',
  group: 'TK A',
  student: { ...blankStudent(), name: 'Contoh', gender: 'L', nik: '3507000000000001', familyCard: '3507000000000002', birthPlace: 'Malang', birthDate: `${thisYear - 5}-01-01`, childOrder: '1', siblings: '0', kip: 'tidak' },
  address: { street: 'Jalan', rt: '1', rw: '1', hamlet: '', village: 'Desa', district: 'Kecamatan', postalCode: '65171', residence: 'Bersama orang tua', transport: 'Jalan kaki', distance: 'kurang', distanceKm: '', travelHours: '0', travelMinutes: '10' },
  father: { ...blankParent(), name: 'Ayah', birthYear: '1985', education: 'SMA sederajat', job: 'Wiraswasta', income: 'Rp1.000.000 – Rp1.999.999' },
  mother: { ...blankParent(), name: 'Ibu', birthYear: '1987', education: 'SMA sederajat', job: 'Tidak bekerja', income: 'Tidak berpenghasilan' },
  contact: { phone: '081200000000', homePhone: '', email: '' },
  agreement: true,
};

function input(source: Values = values): ApplicationInput {
  // The plain values under the form's proxy: the browser cannot clone a reactive object.
  return { ...structuredClone(toRaw(source)), website: website.value, token: props.form.token } as unknown as ApplicationInput;
}

function issuesOf(candidate: ApplicationInput, keys: readonly string[]): Record<string, string> {
  const parsed = applicationInputSchema.safeParse(candidate);
  const found: Record<string, string> = {};
  if (parsed.success) return found;
  for (const issue of parsed.error.issues) {
    const path = issue.path.join('.');
    if (keys.includes(String(issue.path[0]))) found[path] ??= issue.message;
  }
  return found;
}

/** The steps up to `upTo` as typed, the rest from the sample, so each step's cross-checks run without the later ones filled. */
function checkSteps(upTo: number): Record<string, string> {
  const own = structuredClone(toRaw(values)) as unknown as Bag;
  const candidate = structuredClone(SAMPLE) as unknown as Bag;
  for (const key of STEPS.slice(0, upTo + 1).flatMap((item) => item.keys)) candidate[key] = own[key];
  return issuesOf(input(candidate as unknown as Values), STEPS.slice(0, upTo + 1).flatMap((item) => item.keys));
}

const stepOf = (path: string) => STEPS.findIndex((item) => (item.keys as readonly string[]).includes(path.split('.')[0]!));

async function showFirstError(): Promise<void> {
  await nextTick();
  const first = Object.keys(errors.value)
    .map((path) => document.getElementById(id(path)))
    .filter((element): element is HTMLElement => element !== null)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
  first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  first?.focus({ preventScroll: true });
}

async function goTo(next: number): Promise<void> {
  step.value = next;
  reached.value = Math.max(reached.value, next);
  notice.value = null;
  await nextTick();
  root.value?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

async function forward(): Promise<void> {
  const found = { ...checkSteps(step.value), ...(step.value >= DOCUMENT_STEP ? documentIssues() : {}) };
  if (Object.keys(found).length) {
    errors.value = found;
    const earliest = Math.min(...Object.keys(found).map(stepOf));
    if (earliest < step.value) {
      step.value = earliest;
      notice.value = FIX_HERE;
    } else {
      notice.value = FIX_MARKED;
    }
    return showFirstError();
  }
  errors.value = {};
  await goTo(step.value + 1);
}

// The registration as it will be sent, for the last look.
const review = computed(() => {
  if (step.value !== STEPS.length - 1) return [];
  const parsed = applicationInputSchema.safeParse(input({ ...structuredClone(toRaw(values)), agreement: true } as Values));
  return parsed.success ? applicationSections(parsed.data as unknown as ApplicationValues) : [];
});
const SECTION_STEP: Record<string, number> = { Pendaftaran: 0, 'Data pribadi': 1, 'Data periodik': 1, 'Tempat tinggal': 2, 'Ayah kandung': 3, 'Ibu kandung': 3, Wali: 3, Kontak: 4, Prestasi: 4, Beasiswa: 4, Kesejahteraan: 4 };
const documentsToSend = () => Object.fromEntries(Object.entries(picked).map(([kind, item]) => [kind, item.file])) as Partial<Record<DocumentKind, File>>;

// ---------------------------------------------------------------------------
// Sending

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function send(token: string, retried = false): Promise<void> {
  const result = await props.client.submit({ ...input(), token }, documentsToSend());
  if (result.ok) {
    receipt.value = result.receipt;
    touched.value = false;
    forgetDraft();
    for (const kind of Object.keys(picked) as DocumentKind[]) drop(kind);
    await nextTick();
    root.value?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  if (result.code === 'FORM_EXPIRED' && !retried) {
    // The page stayed open for hours: take a fresh form and send again once it is old enough to be accepted.
    const fresh = await props.refresh();
    if (fresh?.token) {
      await wait(MIN_FILL_MS + 500);
      return send(fresh.token, true);
    }
  }
  if (result.code === 'VALIDATION_ERROR') {
    errors.value = Object.fromEntries(Object.entries(result.errors).map(([path, messages]) => [path, messages[0] ?? 'Periksa isian ini']));
    const earliest = Math.min(...Object.keys(errors.value).map(stepOf).filter((index) => index >= 0), STEPS.length - 1);
    step.value = earliest;
    notice.value = FIX_MARKED;
    return showFirstError();
  }
  if (result.code === 'ALREADY_REGISTERED') {
    errors.value = { 'student.nik': 'NIK ini sudah terdaftar tahun ajaran ini.' };
    step.value = 1;
    notice.value = 'Anak dengan NIK ini sudah terdaftar. Bila ada data yang salah, hubungi panitia lewat WhatsApp.';
    return showFirstError();
  }
  if (result.code === 'PPDB_CLOSED') {
    await props.refresh();
    notice.value = 'Pendaftaran online baru saja ditutup panitia. Hubungi panitia lewat WhatsApp.';
    return;
  }
  if (result.code === 'PAYLOAD_TOO_LARGE') {
    step.value = DOCUMENT_STEP;
    notice.value = 'Berkas yang diunggah terlalu besar. Ganti PDF yang besar dengan foto, lalu kirim lagi.';
    return;
  }
  if (result.status === 429) {
    notice.value = 'Terlalu banyak pendaftaran dari jaringan ini dalam satu jam. Coba lagi nanti, atau hubungi panitia.';
    return;
  }
  if (result.code === 'NETWORK') {
    notice.value = 'Koneksi terputus. Isian Anda masih ada; periksa internet lalu tekan Kirim lagi.';
    return;
  }
  // A refused or broken send: take a fresh form so the next press can go through.
  await props.refresh();
  notice.value = 'Pendaftaran belum terkirim. Isian Anda masih ada; tunggu sebentar lalu tekan Kirim lagi.';
}

async function submit(): Promise<void> {
  if (sending.value) return;
  notice.value = null;
  const found = { ...issuesOf(input(), STEPS.flatMap((item) => item.keys)), ...documentIssues() };
  if (Object.keys(found).length) {
    errors.value = found;
    step.value = Math.min(...Object.keys(found).map(stepOf).filter((index) => index >= 0));
    notice.value = step.value === STEPS.length - 1 ? null : FIX_MARKED;
    return showFirstError();
  }
  errors.value = {};
  sending.value = true;
  try {
    await send(props.form.token);
  } finally {
    sending.value = false;
  }
}

/** Another child of the same family: the address, parents and contact stay. */
async function again(): Promise<void> {
  Object.assign(values.student, blankStudent());
  Object.assign(values.periodic, blank().periodic);
  values.group = '';
  values.registrationType = 'baru';
  values.previousSchool = '';
  values.achievements = [];
  values.scholarships = [];
  values.agreement = false;
  // The family's KK and transfer proof are not this child's: each registration sends its own.
  for (const kind of Object.keys(picked) as DocumentKind[]) drop(kind);
  receipt.value = null;
  errors.value = {};
  notice.value = null;
  step.value = 0;
  reached.value = 0;
  await props.refresh();
  await nextTick();
  root.value?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

// ---------------------------------------------------------------------------
// After sending

const copied = ref(false);
async function copyCode(): Promise<void> {
  if (!receipt.value) return;
  try {
    await navigator.clipboard.writeText(receipt.value.code);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    // Without clipboard access the code is still on screen to write down.
  }
}
const registeredAt = computed(() =>
  receipt.value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(receipt.value.createdAt) + ' WIB' : '',
);
const confirmLink = computed(() => {
  const done = receipt.value;
  if (!done?.confirm) return null;
  const lines = [
    'Assalamualaikum, saya sudah mengisi formulir PPDB online.',
    `Nomor pendaftaran: ${done.code}`,
    `Nama anak: ${done.name}`,
    `Jenjang: ${LEVEL_NAME[done.level]} (${done.group})`,
  ];
  lines.push('Berkas dan bukti transfer sudah saya unggah di formulir.');
  return whatsappLink(done.confirm.phone, lines.join('\n'));
});

// ---------------------------------------------------------------------------
// The draft kept in this tab

const DRAFT_KEY = 'ppdb-draft';
function forgetDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage blocked: nothing was kept.
  }
}
let saveTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  values,
  () => {
    if (!touched.value || receipt.value) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ values: toRaw(values), guardian: guardianOpen.value, welfare: welfareOpen.value }));
      } catch {
        // Storage full or blocked: the form still works, only a reload loses it.
      }
    }, 400);
  },
  { deep: true },
);

const beforeUnload = (event: BeforeUnloadEvent) => {
  if (touched.value && !receipt.value) event.preventDefault();
};
onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload);
  try {
    const kept = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as { values: Values; guardian: boolean; welfare: boolean } | null;
    if (kept?.values) {
      Object.assign(values, { ...blank(), ...kept.values, level: props.level });
      if (!GROUPS[props.level].includes(values.group)) values.group = '';
      guardianOpen.value = kept.guardian;
      welfareOpen.value = kept.welfare;
      for (const path of ['student.specialNeeds', 'father.specialNeeds', 'mother.specialNeeds']) needsOpen[path] = !needs(path).includes('Tidak');
      touched.value = true;
    }
  } catch {
    // No usable draft: start empty.
  }
});
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload);
  clearTimeout(saveTimer);
  for (const kind of Object.keys(picked) as DocumentKind[]) drop(kind);
});

const levelName = computed(() => LEVEL_NAME[values.level as Level]);
</script>

<template>
  <div ref="root" class="pf">
    <div v-if="receipt" class="pf-done" role="status" aria-live="polite">
      <CheckCircle2 :size="48" aria-hidden="true" class="pf-done-icon" />
      <h2>Pendaftaran terkirim.</h2>
      <p class="pf-done-lead">{{ receipt.name }} terdaftar sebagai calon siswa {{ LEVEL_NAME[receipt.level] }}, {{ receipt.group }}, pada {{ registeredAt }}.</p>
      <div class="pf-code">
        <span>Nomor pendaftaran</span>
        <b class="num">{{ receipt.code }}</b>
        <button type="button" class="pf-copy" @click="copyCode"><component :is="copied ? Check : Copy" :size="16" aria-hidden="true" />{{ copied ? 'Tersalin' : 'Salin' }}</button>
      </div>
      <p class="pf-keep">Simpan atau screenshot nomor ini. Panitia memakainya untuk mencari data pendaftaran.</p>

      <ol class="pf-todo">
        <li v-if="receipt.confirm">
          <span class="pf-todo-n">1</span>
          <div>
            <b>Konfirmasi ke panitia</b>
            <p>Kirim nomor pendaftaran lewat WhatsApp ke {{ receipt.confirm.name }} (<span class="num">{{ phoneDisplay(receipt.confirm.phone) }}</span>). Berkas dan bukti transfer sudah ikut terkirim.</p>
          </div>
        </li>
        <li>
          <span class="pf-todo-n">{{ receipt.confirm ? 2 : 1 }}</span>
          <div>
            <b>Tunggu kabar dari panitia</b>
            <p>Panitia memeriksa data dan berkas, lalu menghubungi Anda lewat nomor WhatsApp yang diisi.</p>
          </div>
        </li>
      </ol>
      <section v-if="receipt.nextSteps" class="pf-next">
        <h3>Pesan dari panitia</h3>
        <p>{{ receipt.nextSteps }}</p>
      </section>
      <div class="pf-done-actions">
        <a v-if="confirmLink" :href="confirmLink" target="_blank" rel="noopener noreferrer" class="s-btn s-btn--acc"><MessageCircle :size="18" aria-hidden="true" />Konfirmasi lewat WhatsApp</a>
        <a v-if="receipt.groupLink" :href="receipt.groupLink" target="_blank" rel="noopener noreferrer" class="s-btn s-btn--line"><Users :size="18" aria-hidden="true" />Gabung grup wali</a>
      </div>
      <button type="button" class="pf-again" @click="again">Daftarkan anak lain <ArrowRight :size="16" aria-hidden="true" /></button>
    </div>

    <form v-else class="pf-form" novalidate @submit.prevent="step === STEPS.length - 1 ? submit() : forward()">
      <nav class="pf-steps" aria-label="Langkah pendaftaran">
        <ol>
          <li v-for="(item, index) in STEPS" :key="item.title">
            <button
              type="button"
              class="pf-stepper"
              :class="{ 'is-on': step === index, 'is-done': index < step || (index <= reached && index !== step) }"
              :disabled="index > reached"
              :aria-current="step === index ? 'step' : undefined"
              @click="goTo(index)"
            >
              <span class="pf-stepper-n"><Check v-if="index < step" :size="15" :stroke-width="3" aria-hidden="true" /><template v-else>{{ index + 1 }}</template></span>
              <span class="pf-stepper-t">{{ item.title }}</span>
            </button>
          </li>
        </ol>
        <p class="pf-steps-now">Langkah {{ step + 1 }} dari {{ STEPS.length }} · <b>{{ STEPS[step]!.title }}</b></p>
      </nav>

      <template v-if="step === 0">
        <fieldset class="pf-part">
          <legend>{{ values.level === 'paud' ? 'Kelompok yang dituju' : 'Kelas yang dituju' }}</legend>
          <div class="pf-field" :class="{ 'is-bad': err('group') }">
            <span :id="id('group-label')" class="pf-label">{{ levelName }}</span>
            <div :id="id('group')" class="pf-tiles" role="radiogroup" :aria-labelledby="id('group-label')" tabindex="-1">
              <label v-for="option in GROUPS[values.level as Level]" :key="option" class="pf-tile">
                <input type="radio" name="group" :value="option" :checked="values.group === option" @change="set('group', option)" />
                <span><b>{{ option }}</b><small v-if="GROUP_HINT[option]">{{ GROUP_HINT[option] }}</small></span>
              </label>
            </div>
            <small v-if="err('group')" class="pf-error">{{ err('group') }}</small>
          </div>
        </fieldset>
      </template>

      <fieldset v-for="group in groups" :key="group.title" class="pf-part">
        <legend>
          {{ group.title }}
          <button v-if="group.remove" type="button" class="pf-remove" :aria-label="`Hapus ${group.title.toLowerCase()}`" @click="group.remove"><X :size="18" /></button>
        </legend>
        <p v-if="group.note" class="pf-note">{{ group.note }}</p>
        <div class="pf-grid">
          <div v-for="field in group.fields" :key="field.path" class="pf-field" :class="{ 'pf-wide': field.wide, 'pf-short': field.short, 'is-bad': err(field.path) }">
            <template v-if="field.kind === 'radio'">
              <span :id="id(`${field.path}-label`)" class="pf-label">{{ field.label }}</span>
              <div :id="id(field.path)" class="pf-choices" role="radiogroup" :aria-labelledby="id(`${field.path}-label`)" tabindex="-1">
                <label v-for="option in field.options" :key="option" class="pf-choice">
                  <input type="radio" :name="field.path" :value="option" :checked="get(field.path) === option" @change="set(field.path, option)" />
                  <span>{{ field.labels?.[option] ?? option }}</span>
                </label>
              </div>
            </template>
            <template v-else-if="field.kind === 'needs'">
              <span :id="id(`${field.path}-label`)" class="pf-label">{{ field.label }}</span>
              <div :id="id(field.path)" class="pf-choices" role="radiogroup" :aria-labelledby="id(`${field.path}-label`)" tabindex="-1">
                <label class="pf-choice">
                  <input type="radio" :name="field.path" :checked="!needsOpen[field.path]" @change="setNeeds(field.path, false)" />
                  <span>Tidak</span>
                </label>
                <label class="pf-choice">
                  <input type="radio" :name="field.path" :checked="needsOpen[field.path]" @change="setNeeds(field.path, true)" />
                  <span>Ya</span>
                </label>
              </div>
              <div v-if="needsOpen[field.path]" class="pf-checks">
                <label v-for="option in NEED_OPTIONS" :key="option" class="pf-check">
                  <input type="checkbox" :checked="needs(field.path).includes(option)" @change="toggleNeed(field.path, option, ($event.target as HTMLInputElement).checked)" />
                  <span>{{ option }}</span>
                </label>
              </div>
            </template>
            <template v-else-if="field.kind === 'select'">
              <label :for="id(field.path)" class="pf-label">{{ field.label }}</label>
              <select :id="id(field.path)" :value="text(field.path)" :aria-invalid="Boolean(err(field.path))" @change="set(field.path, ($event.target as HTMLSelectElement).value)">
                <option value="" disabled>Pilih</option>
                <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
              </select>
            </template>
            <template v-else>
              <label :for="id(field.path)" class="pf-label">{{ field.label }}</label>
              <input
                :id="id(field.path)"
                :value="text(field.path)"
                :type="field.kind === 'date' ? 'date' : (field.type ?? 'text')"
                :inputmode="field.mode"
                :maxlength="field.max"
                :placeholder="field.placeholder"
                :autocomplete="field.autocomplete ?? 'off'"
                :max="field.kind === 'date' ? `${thisYear}-12-31` : undefined"
                :aria-invalid="Boolean(err(field.path))"
                @input="set(field.path, ($event.target as HTMLInputElement).value)"
              />
            </template>
            <small v-if="err(field.path)" class="pf-error">{{ err(field.path) }}</small>
            <small v-else-if="field.hint" class="pf-hint">{{ field.hint }}</small>
          </div>
        </div>
      </fieldset>

      <div v-if="step === 3 && !guardianOpen" class="pf-adds">
        <button type="button" class="pf-add" @click="guardianOpen = true"><Plus :size="17" aria-hidden="true" />Isi data wali</button>
        <span>Hanya bila anak diasuh wali selain orang tua.</span>
      </div>
      <div v-if="step === 4" class="pf-adds">
        <button v-if="values.achievements.length < 3" type="button" class="pf-add" @click="values.achievements.push(blankAchievement())"><Plus :size="17" aria-hidden="true" />Tambah prestasi</button>
        <button v-if="values.scholarships.length < 3" type="button" class="pf-add" @click="values.scholarships.push(blankScholarship())"><Plus :size="17" aria-hidden="true" />Tambah beasiswa</button>
        <button v-if="!welfareOpen" type="button" class="pf-add" @click="welfareOpen = true"><Plus :size="17" aria-hidden="true" />Kartu kesejahteraan (PKH, PIP, KKS)</button>
        <span>Semuanya boleh dilewati.</span>
      </div>

      <template v-if="step === DOCUMENT_STEP">
        <fieldset class="pf-part">
          <legend>Unggah berkas</legend>
          <p class="pf-note">Foto dengan kamera HP sudah cukup, asal seluruh lembar masuk dan tulisannya terbaca. Bisa juga file PDF, paling besar 5 MB per berkas.</p>
          <div v-if="levelPayment" class="pf-pay">
            <div>
              <span class="pf-pay-k">Biaya pendaftaran ditransfer ke {{ levelPayment.bank }}</span>
              <b class="num">{{ levelPayment.number }}</b>
              <span class="pf-pay-holder">a.n. {{ levelPayment.holder }}</span>
            </div>
            <button type="button" class="pf-copy" @click="copyAccount"><component :is="accountCopied ? Check : Copy" :size="16" aria-hidden="true" />{{ accountCopied ? 'Tersalin' : 'Salin nomor' }}</button>
          </div>
          <p v-if="!requirements.length" class="pf-note">{{ levelName }} tidak meminta berkas untuk saat ini. Lanjutkan ke langkah berikutnya.</p>
          <div v-else class="pf-docs">
            <div v-for="requirement in requirements" :key="requirement.kind" class="pf-doc" :class="{ 'is-bad': err(`documents.${requirement.kind}`), 'is-set': picked[requirement.kind] }">
              <div class="pf-doc-head">
                <b :id="id(`documents.${requirement.kind}-label`)">{{ requirement.label }}</b>
                <span class="pf-doc-tag" :class="{ 'pf-doc-tag--must': requirement.required }">{{ requirement.required ? 'Wajib' : 'Boleh menyusul' }}</span>
              </div>
              <p class="pf-doc-hint">{{ requirement.hint }}</p>
              <div v-if="picked[requirement.kind]" class="pf-doc-file">
                <img v-if="picked[requirement.kind]!.preview" :src="picked[requirement.kind]!.preview!" :alt="`Pratinjau ${requirement.label.toLowerCase()}`" class="pf-doc-thumb" />
                <span v-else class="pf-doc-pdf" aria-hidden="true"><FileText :size="26" /><small>PDF</small></span>
                <span class="pf-doc-meta"><b>{{ picked[requirement.kind]!.file.name }}</b><small>{{ fileSize(picked[requirement.kind]!.file.size) }}</small></span>
                <span class="pf-doc-actions">
                  <label class="pf-doc-btn">
                    Ganti
                    <input type="file" :accept="DOCUMENT_ACCEPT" class="pf-doc-input" @change="choose(requirement.kind, $event)" />
                  </label>
                  <button type="button" class="pf-doc-btn pf-doc-btn--drop" :aria-label="`Hapus ${requirement.label.toLowerCase()}`" @click="drop(requirement.kind)"><X :size="16" aria-hidden="true" /></button>
                </span>
              </div>
              <label v-else class="pf-doc-pick" :class="{ 'is-busy': preparing[requirement.kind] }">
                <LoaderCircle v-if="preparing[requirement.kind]" :size="22" class="pf-spin" aria-hidden="true" />
                <Upload v-else :size="22" aria-hidden="true" />
                <span>{{ preparing[requirement.kind] ? 'Menyiapkan…' : 'Pilih foto atau PDF' }}</span>
                <input
                  :id="id(`documents.${requirement.kind}`)"
                  type="file"
                  :accept="DOCUMENT_ACCEPT"
                  class="pf-doc-input"
                  :aria-labelledby="id(`documents.${requirement.kind}-label`)"
                  :aria-invalid="Boolean(err(`documents.${requirement.kind}`))"
                  :disabled="preparing[requirement.kind]"
                  @change="choose(requirement.kind, $event)"
                />
              </label>
              <small v-if="err(`documents.${requirement.kind}`)" class="pf-error">{{ err(`documents.${requirement.kind}`) }}</small>
            </div>
          </div>
        </fieldset>
      </template>

      <template v-if="step === STEPS.length - 1">
        <div class="pf-part pf-review">
          <h3 class="pf-review-title">Periksa sekali lagi</h3>
          <p class="pf-note">Pastikan data sama dengan KK dan akta kelahiran. Tekan Ubah untuk membetulkan.</p>
          <section v-for="section in review" :key="section.title" class="pf-sum">
            <header>
              <h4>{{ section.title }}</h4>
              <button type="button" class="pf-edit" @click="goTo(SECTION_STEP[section.title] ?? 0)">Ubah</button>
            </header>
            <dl>
              <div v-for="[label, value] in section.rows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
            </dl>
          </section>
          <section class="pf-sum">
            <header>
              <h4>Berkas</h4>
              <button type="button" class="pf-edit" @click="goTo(DOCUMENT_STEP)">Ubah</button>
            </header>
            <ul class="pf-sum-docs">
              <li v-for="requirement in requirements" :key="requirement.kind" :class="{ 'is-missing': !picked[requirement.kind] }">
                <Check v-if="picked[requirement.kind]" :size="16" :stroke-width="3" aria-hidden="true" />
                <X v-else :size="16" :stroke-width="3" aria-hidden="true" />
                <span>{{ requirement.label }}<small v-if="!picked[requirement.kind]"> · belum diunggah</small></span>
              </li>
            </ul>
            <p v-if="pickedList.length" class="pf-sum-size">{{ pickedList.length }} berkas, {{ fileSize(pickedBytes) }} ikut terkirim.</p>
          </section>
          <label class="pf-agree" :class="{ 'is-bad': err('agreement') }">
            <input :id="id('agreement')" type="checkbox" :checked="values.agreement" @change="set('agreement', ($event.target as HTMLInputElement).checked)" />
            <span>Saya menyatakan data ini benar dan sesuai dokumen, dan setuju data dipakai panitia PPDB {{ levelName }} untuk pendaftaran dan pendataan Dapodik.</span>
          </label>
          <small v-if="err('agreement')" class="pf-error">{{ err('agreement') }}</small>
        </div>
      </template>

      <div class="pf-trap" aria-hidden="true">
        <label>Website <input v-model="website" name="website" tabindex="-1" autocomplete="off" /></label>
      </div>

      <p v-if="notice" class="pf-notice" role="alert">{{ notice }}</p>
      <div class="pf-nav">
        <button v-if="step > 0" type="button" class="s-btn s-btn--line pf-back" @click="goTo(step - 1)"><ArrowLeft :size="18" aria-hidden="true" />Kembali</button>
        <button v-if="step < STEPS.length - 1" type="submit" class="s-btn s-btn--acc pf-next-btn">Lanjut <ArrowRight :size="18" aria-hidden="true" /></button>
        <button v-else type="submit" class="s-btn s-btn--acc pf-next-btn" :disabled="sending">
          <LoaderCircle v-if="sending" :size="18" class="pf-spin" aria-hidden="true" />
          {{ sending ? (pickedList.length ? 'Mengirim data dan berkas…' : 'Mengirim…') : 'Kirim pendaftaran' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.pf { scroll-margin-top: 100px; }
.pf-form { display: grid; gap: 16px; }

.pf-steps { padding: 18px 20px; border: 1px solid var(--im-line); border-radius: 22px; background: #fff; }
.pf-steps ol { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
.pf-stepper { display: flex; width: 100%; flex-direction: column; align-items: center; gap: 8px; padding: 4px 2px; color: var(--im-mute); font-size: 13px; font-weight: 700; text-align: center; }
.pf-stepper:disabled { cursor: default; }
.pf-stepper-n { display: grid; width: 34px; height: 34px; place-items: center; border: 1.5px solid var(--im-line-strong); border-radius: 11px; background: #fff; color: var(--im-mute); font-family: var(--im-display); font-size: 16px; font-weight: 800; }
.pf-stepper.is-done { color: var(--im-ink-2); }
.pf-stepper.is-done .pf-stepper-n { border-color: var(--acc); color: var(--acc); }
.pf-stepper.is-on { color: var(--im-ink); }
.pf-stepper.is-on .pf-stepper-n { border-color: var(--acc); background: var(--acc); color: #fff; }
.pf-steps-now { display: none; margin: 12px 0 0; color: var(--im-ink-2); font-size: 14px; text-align: center; }

.pf-part { min-width: 0; margin: 0; padding: 30px 32px 32px; border: 1px solid var(--im-line); border-radius: 24px; background: #fff; }
.pf-part legend { float: left; display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; padding: 0; font-family: var(--im-display); font-size: 24px; font-weight: 800; letter-spacing: -.02em; line-height: 1.1; }
.pf-part legend + * { clear: both; }
.pf-note { clear: both; margin: -10px 0 18px; color: var(--im-mute); font-size: 14.5px; }
.pf-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 18px 16px; }
.pf-field { display: grid; grid-column: span 3; align-content: start; gap: 7px; min-width: 0; }
.pf-short { grid-column: span 2; }
.pf-wide { grid-column: 1 / -1; }
.pf-label { font-size: 14.5px; font-weight: 700; }
.pf-field input:not([type='radio']):not([type='checkbox']), .pf-field select {
  width: 100%;
  min-height: 52px;
  padding: 0 16px;
  border: 1.5px solid var(--im-line-strong);
  border-radius: 14px;
  background: #fff;
  font-size: 16px;
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.pf-field select { appearance: none; padding-right: 44px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='%232A1530' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-position: right 14px center; background-repeat: no-repeat; }
.pf-field select:has(option[value='']:checked) { color: var(--im-mute); }
.pf-field select option { color: var(--im-ink); }
.pf-field input:focus, .pf-field select:focus { border-color: var(--acc); box-shadow: 0 0 0 3px var(--acc-soft); }
.pf-field.is-bad input:not([type='radio']):not([type='checkbox']), .pf-field.is-bad select { border-color: var(--im-red); }
.pf-hint { color: var(--im-mute); font-size: 13px; }
.pf-error { color: var(--im-red); font-size: 13px; font-weight: 700; }

.pf-pay { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 20px; margin-bottom: 18px; padding: 20px 22px; border-radius: 18px; background: var(--im-plum); color: #fff; }
.pf-pay > div { display: grid; min-width: 0; gap: 2px; }
.pf-pay-k { color: var(--im-sun); font-size: 12.5px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
.pf-pay b { font-family: var(--im-display); font-size: 26px; font-weight: 800; letter-spacing: .02em; overflow-wrap: anywhere; }
.pf-pay-holder { color: rgba(255, 255, 255, .78); font-size: 14.5px; font-weight: 600; }
.pf-pay .pf-copy { margin-left: 0; }

.pf-docs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.pf-doc { display: flex; min-width: 0; flex-direction: column; gap: 8px; padding: 18px; border: 1.5px solid var(--im-line); border-radius: 18px; }
.pf-doc.is-set { border-color: var(--acc); }
.pf-doc.is-bad { border-color: var(--im-red); }
.pf-doc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.pf-doc-head b { font-size: 16px; font-weight: 800; line-height: 1.3; }
.pf-doc-tag { flex: none; padding: 3px 8px; border-radius: 7px; background: var(--im-paper-2); color: var(--im-ink-2); font-size: 12px; font-weight: 800; }
.pf-doc-tag--must { background: var(--im-ink); color: #fff; }
.pf-doc-hint { margin: 0; color: var(--im-mute); font-size: 13.5px; line-height: 1.45; }
.pf-doc-pick { position: relative; display: flex; min-height: 64px; align-items: center; justify-content: center; gap: 10px; margin-top: auto; padding: 12px 16px; border: 1.5px dashed var(--im-line-strong); border-radius: 14px; background: var(--im-paper); color: var(--im-ink); font-size: 15px; font-weight: 800; cursor: pointer; transition: border-color .15s, background-color .15s; }
.pf-doc-pick:hover { border-color: var(--acc); }
.pf-doc-pick:focus-within { border-color: var(--acc); box-shadow: 0 0 0 3px var(--acc-soft); }
.pf-doc-pick.is-busy { cursor: progress; }
.pf-doc-pick svg { color: var(--acc); }
.pf-doc-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.pf-doc-file { display: flex; align-items: center; gap: 12px; margin-top: auto; padding: 10px; border-radius: 14px; background: var(--im-paper); }
.pf-doc-thumb { width: 56px; height: 56px; flex: none; border-radius: 10px; background: #fff; object-fit: cover; }
.pf-doc-pdf { display: grid; width: 56px; height: 56px; flex: none; place-content: center; justify-items: center; border-radius: 10px; background: var(--im-ink); color: #fff; }
.pf-doc-pdf small { font-size: 10px; font-weight: 800; letter-spacing: .08em; }
.pf-doc-meta { display: grid; min-width: 0; flex: 1; }
.pf-doc-meta b { overflow: hidden; font-size: 14px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.pf-doc-meta small { color: var(--im-mute); font-size: 12.5px; font-weight: 600; }
.pf-doc-actions { display: flex; flex: none; gap: 6px; }
.pf-doc-btn { position: relative; display: inline-grid; height: 38px; min-width: 38px; place-items: center; padding: 0 12px; border: 1.5px solid var(--im-line-strong); border-radius: 11px; background: #fff; font-size: 13.5px; font-weight: 800; cursor: pointer; }
.pf-doc-btn:hover, .pf-doc-btn:focus-within { border-color: var(--acc); }
.pf-doc-btn--drop { padding: 0; color: var(--im-mute); }
.pf-doc-btn--drop:hover { border-color: var(--im-red); background: var(--im-red-soft); color: var(--im-red); }

.pf-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; outline: none; }
.pf-tile { position: relative; }
.pf-tile input { position: absolute; opacity: 0; pointer-events: none; }
.pf-tile > span { display: flex; height: 100%; min-height: 64px; flex-direction: column; justify-content: center; padding: 12px 16px; border: 1.5px solid var(--im-line-strong); border-radius: 14px; cursor: pointer; transition: border-color .15s, background-color .15s; }
.pf-tile b { font-size: 16px; font-weight: 800; }
.pf-tile small { color: var(--im-mute); font-size: 12.5px; font-weight: 600; line-height: 1.35; }
.pf-tile > span:hover { border-color: var(--acc); }
.pf-tile input:checked + span { border-color: var(--acc); background: var(--acc); color: #fff; }
.pf-tile input:checked + span small { color: rgba(255, 255, 255, .82); }
.pf-tile input:focus-visible + span { box-shadow: 0 0 0 3px var(--acc-soft); }
.pf-field.is-bad .pf-tile > span { border-color: var(--im-red); }

.pf-choices { display: flex; flex-wrap: wrap; gap: 8px; outline: none; }
.pf-choice { position: relative; flex: 1 1 120px; }
.pf-choice input { position: absolute; opacity: 0; pointer-events: none; }
.pf-choice span { display: flex; min-height: 52px; align-items: center; justify-content: center; padding: 8px 14px; border: 1.5px solid var(--im-line-strong); border-radius: 14px; font-size: 15px; font-weight: 700; text-align: center; cursor: pointer; transition: border-color .15s, background-color .15s; }
.pf-choice span:hover { border-color: var(--acc); }
.pf-choice input:checked + span { border-color: var(--acc); background: var(--acc); color: #fff; }
.pf-choice input:focus-visible + span { box-shadow: 0 0 0 3px var(--acc-soft); }
.pf-field.is-bad .pf-choice span { border-color: var(--im-red); }

.pf-checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; margin-top: 4px; padding: 16px; border-radius: 16px; background: var(--im-paper); }
.pf-check { display: flex; align-items: center; gap: 10px; min-height: 36px; font-size: 14.5px; font-weight: 600; cursor: pointer; }
.pf-check input, .pf-agree input { width: 20px; height: 20px; flex: none; accent-color: var(--acc); }

.pf-remove { display: grid; width: 40px; height: 40px; flex: none; place-items: center; border-radius: 12px; color: var(--im-mute); }
.pf-remove:hover { background: var(--im-red-soft); color: var(--im-red); }
.pf-adds { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; }
.pf-adds span { color: var(--im-mute); font-size: 14px; }
.pf-add { display: inline-flex; height: 46px; align-items: center; gap: 8px; padding: 0 18px; border: 1.5px dashed var(--im-line-strong); border-radius: 13px; background: #fff; font-size: 14.5px; font-weight: 700; }
.pf-add:hover { border-color: var(--acc); color: var(--acc-deep); }

.pf-review-title { margin: 0; font-family: var(--im-display); font-size: 24px; font-weight: 800; letter-spacing: -.02em; }
.pf-review .pf-note { margin: 6px 0 4px; }
.pf-sum { margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--im-line); }
.pf-sum header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.pf-sum h4 { margin: 0; font-size: 16px; font-weight: 800; }
.pf-edit { color: var(--acc-deep); font-size: 14px; font-weight: 800; text-decoration: underline; text-underline-offset: 3px; }
.pf-sum dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 24px; margin: 12px 0 0; }
.pf-sum dl div { min-width: 0; }
.pf-sum dt { color: var(--im-mute); font-size: 13px; font-weight: 600; }
.pf-sum dd { margin: 2px 0 0; font-size: 15px; font-weight: 700; overflow-wrap: anywhere; }
.pf-sum-docs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 24px; margin: 12px 0 0; padding: 0; list-style: none; }
.pf-sum-docs li { display: flex; align-items: flex-start; gap: 8px; font-size: 15px; font-weight: 700; }
.pf-sum-docs svg { flex: none; margin-top: 3px; color: var(--acc); }
.pf-sum-docs .is-missing { color: var(--im-mute); }
.pf-sum-docs .is-missing svg { color: var(--im-mute); }
.pf-sum-docs small { font-size: 13px; font-weight: 600; }
.pf-sum-size { margin: 10px 0 0; color: var(--im-mute); font-size: 13.5px; }
.pf-agree { display: flex; align-items: flex-start; gap: 12px; margin-top: 26px; padding: 18px; border-radius: 16px; background: var(--im-paper); font-size: 15px; font-weight: 600; line-height: 1.5; cursor: pointer; }
.pf-agree input { margin-top: 2px; }
.pf-agree.is-bad { box-shadow: inset 0 0 0 1.5px var(--im-red); }

.pf-trap { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.pf-notice { margin: 0; padding: 14px 18px; border-radius: 14px; background: var(--im-red-soft); color: var(--im-red); font-size: 15px; font-weight: 700; }
.pf-nav { display: flex; gap: 12px; margin-top: 4px; }
.pf-next-btn { min-width: 220px; height: 56px; margin-left: auto; font-size: 16px; }
.pf-next-btn:disabled { opacity: .75; cursor: progress; }
.pf-back { height: 56px; }
.pf-spin { animation: pf-spin 1s linear infinite; }
@keyframes pf-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .pf-spin { animation-duration: 3s; } }

.pf-done { padding: 44px 48px; border: 1px solid var(--im-line); border-radius: 28px; background: #fff; }
.pf-done-icon { color: var(--acc); }
.pf-done h2 { margin: 14px 0 0; font-family: var(--im-display); font-size: 40px; font-weight: 800; letter-spacing: -.03em; line-height: 1.02; }
.pf-done-lead { margin: 10px 0 0; color: var(--im-ink-2); font-size: 17px; }
.pf-code { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; margin-top: 26px; padding: 22px 24px; border-radius: 20px; background: var(--acc); color: #fff; }
.pf-code span { flex-basis: 100%; font-size: 13px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; opacity: .85; }
.pf-code b { font-family: var(--im-display); font-size: 38px; font-weight: 800; letter-spacing: .01em; line-height: 1.1; }
.pf-copy { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 9px 14px; border-radius: 11px; background: #fff; color: var(--im-ink); font-size: 14px; font-weight: 800; }
.pf-keep { margin: 12px 0 0; color: var(--im-mute); font-size: 14px; }
.pf-todo { display: grid; gap: 16px; margin: 26px 0 0; padding: 0; list-style: none; }
.pf-todo li { display: flex; gap: 14px; }
.pf-todo-n { display: grid; width: 32px; height: 32px; flex: none; place-items: center; border-radius: 10px; background: var(--im-plum); color: #fff; font-family: var(--im-display); font-size: 16px; font-weight: 800; }
.pf-todo b { font-size: 16px; font-weight: 800; }
.pf-todo p { margin: 3px 0 0; color: var(--im-ink-2); font-size: 15.5px; }
.pf-strong { color: var(--im-ink); font-weight: 800; }
.pf-next { margin-top: 24px; padding: 22px 24px; border-radius: 20px; background: var(--im-paper); }
.pf-next h3 { margin: 0; font-size: 16px; font-weight: 800; }
.pf-next p { margin: 8px 0 0; overflow-wrap: anywhere; font-size: 15.5px; white-space: pre-line; }
.pf-done-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; }
.pf-again { display: inline-flex; align-items: center; gap: 6px; margin-top: 24px; color: var(--im-ink); font-size: 15px; font-weight: 800; text-decoration: underline; text-underline-offset: 4px; }

@media (max-width: 760px) {
  .pf-steps { padding: 14px 12px; }
  .pf-steps ol { gap: 4px; }
  .pf-stepper-t { display: none; }
  .pf-stepper-n { width: 100%; max-width: 40px; height: 32px; }
  .pf-steps-now { display: block; }
}
@media (max-width: 640px) {
  .pf-part { padding: 22px 18px 24px; border-radius: 20px; }
  .pf-part legend { font-size: 21px; }
  .pf-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; }
  .pf-field { grid-column: 1 / -1; }
  .pf-short { grid-column: span 1; }
  .pf-docs, .pf-sum-docs { grid-template-columns: minmax(0, 1fr); }
  .pf-doc { padding: 16px; }
  .pf-pay { padding: 18px; }
  .pf-pay b { font-size: 22px; }
  .pf-sum dl { grid-template-columns: minmax(0, 1fr); }
  .pf-nav { position: sticky; bottom: calc(10px + var(--im-safe-bottom)); z-index: 5; padding: 10px; border: 1px solid var(--im-line); border-radius: 18px; background: #fff; box-shadow: var(--im-shadow-pop); }
  .pf-next-btn { min-width: 0; flex: 1; }
  .pf-back { padding: 0 16px; }
  .pf-done { padding: 30px 20px; border-radius: 22px; }
  .pf-done h2 { font-size: 30px; }
  .pf-code b { font-size: 28px; }
  .pf-done-actions .s-btn { width: 100%; }
}
</style>
