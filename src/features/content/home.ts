import type { Portal } from './contract';

/**
 * A portal's home page, as the school edits it: the sections it is made of,
 * and the text each one carries. A text the school leaves empty shows its
 * `fallback`, so a fresh portal reads as the approved design does. This file
 * imports nothing at run time: the public pages read it too.
 */
export interface HomeTextDef {
  /** `<section>.<part>`, the key the text is saved under. */
  key: string;
  label: string;
  /** What the page shows while the school has written nothing. */
  fallback: string;
  max: number;
  multiline?: boolean;
}

export interface HomeSectionDef {
  key: string;
  label: string;
  /** What the section shows and when, for the admin. */
  note: string;
  /** Whether the school can take the section off the page. */
  hideable: boolean;
  texts: HomeTextDef[];
}

/** What a portal saved about its home page: sections taken off, and the texts written over the fallbacks. */
export interface HomeSettings {
  hidden: string[];
  text: Record<string, string>;
}

const line = (key: string, label: string, fallback: string, max = 120): HomeTextDef => ({ key, label, fallback, max });
const para = (key: string, label: string, fallback: string, max = 400): HomeTextDef => ({ key, label, fallback, max, multiline: true });

/** The hero's heading and paragraph while the portal's Beranda card leaves them empty. */
const HERO: Record<Portal, { title: string; intro: string }> = {
  yayasan: {
    title: "Tumbuh cerdas, kreatif, dan mandiri *bersama Al-Qur'an.*",
    intro:
      "Yayasan Pendidikan Islam Terpadu Insan Mulia menaungi PAUD dan SDIT Insan Mulia di Bululawang, Malang: belajar berbasis Al-Qur'an di lingkungan yang ramah dan hijau.",
  },
  sd: {
    title: "Belajar dengan Al-Qur'an, *tumbuh dengan akhlak.*",
    intro: "Sekolah Dasar Islam Terpadu di bawah Yayasan Insan Mulia, Bululawang. Hafalan Al-Qur'an, adab, dan pembelajaran kreatif untuk kelas 1 sampai 6.",
  },
  paud: {
    title: 'Cerdas, kreatif, dan mandiri *sejak usia dini.*',
    intro:
      "Kelompok Bermain dan TK Islam Terpadu di Bululawang. Bermain dan belajar berbasis Al-Qur'an di lingkungan yang ramah lingkungan, untuk usia 2 sampai 6 tahun.",
  },
};

const VIDEO_NOTE = 'Video YouTube tepat di bawah bagian atas, diputar setelah ditekan. Tampil setelah tautannya diisi.';

function yayasanSections(): HomeSectionDef[] {
  return [
    {
      key: 'hero',
      label: 'Bagian atas',
      note: 'Judul, paragraf, foto utama, angka, dan tombol di paling atas. Tahun ajaran PPDB ditambahkan sendiri di belakang tombol utama; isi kartu moto diambil dari Moto di halaman Profil.',
      hideable: false,
      texts: [
        line('hero.primary', 'Tombol utama', 'Daftar PPDB', 40),
        line('hero.secondary', 'Tombol kedua', 'Profil yayasan', 40),
        line('hero.cardLabel', 'Label kartu moto', 'Moto kami', 40),
      ],
    },
    {
      key: 'video',
      label: 'Video profil',
      note: VIDEO_NOTE,
      hideable: true,
      texts: [
        line('video.kick', 'Label kecil', 'Video profil', 60),
        line('video.title', 'Judul', 'Kenali Insan Mulia lebih dekat.'),
        para('video.lead', 'Paragraf', 'Suasana bermain, belajar, dan keseharian anak-anak PAUD dan SDIT Insan Mulia dalam satu video.'),
      ],
    },
    {
      key: 'schools',
      label: 'Pilihan sekolah',
      note: 'Dua kartu jenjang SDIT dan PAUD. Slogan tiap kartu diambil dari Slogan singkat di Beranda sekolahnya.',
      hideable: true,
      texts: [
        line('schools.kick', 'Label kecil', 'Dua jenjang, satu yayasan', 60),
        line('schools.title', 'Judul', 'Pilih sekolah putra-putri Anda.'),
        para('schools.lead', 'Paragraf', 'Setiap sekolah punya portal sendiri: program belajar, pengembangan diri, prestasi, dan tanya jawab.'),
      ],
    },
    {
      key: 'visimisi',
      label: 'Visi dan misi',
      note: 'Visi dan misi yayasan, diisi di halaman Profil. Selama kosong, dipakai visi dan misi sekolah.',
      hideable: true,
      texts: [line('visimisi.visiKick', 'Label visi', 'Visi', 40), line('visimisi.misiKick', 'Label misi', 'Misi', 40), line('visimisi.button', 'Tombol', 'Profil yayasan', 40)],
    },
    {
      key: 'about',
      label: 'Kenali Insan Mulia',
      note: 'Lima kotak menuju Fasilitas, Agenda, Guru & staf, Prestasi dan Download dokumen.',
      hideable: true,
      texts: [
        line('about.kick', 'Label kecil', 'Kenali Insan Mulia', 60),
        line('about.title', 'Judul', 'Belajar, bermain, dan tumbuh di satu lingkungan.'),
        line('about.more', 'Tautan', 'Profil lengkap yayasan', 40),
        line('about.fasilitasTitle', 'Kotak Fasilitas: judul', 'Fasilitas', 40),
        line('about.fasilitasText', 'Kotak Fasilitas: keterangan', 'Ruang kelas, area bermain luar, dan alat permainan edukatif.', 160),
        line('about.agendaTitle', 'Kotak Agenda: judul', 'Agenda', 40),
        line('about.agendaText', 'Kotak Agenda: keterangan', 'Kegiatan, libur, dan jadwal PPDB.', 160),
        line('about.guruTitle', 'Kotak Guru & staf: judul', 'Guru & staf', 40),
        line('about.guruText', 'Kotak Guru & staf: keterangan', 'Pendidik dan tenaga kependidikan.', 160),
        line('about.prestasiTitle', 'Kotak Prestasi: judul', 'Prestasi', 40),
        line('about.prestasiText', 'Kotak Prestasi: keterangan', 'Capaian siswa SD dan PAUD.', 160),
        line('about.dokumenTitle', 'Kotak Dokumen: judul', 'Download dokumen', 40),
        line('about.dokumenText', 'Kotak Dokumen: keterangan', 'Brosur, formulir, dan berkas resmi.', 160),
      ],
    },
    {
      key: 'news',
      label: 'Berita dan agenda',
      note: 'Tiga berita terbaru dari Yayasan, SDIT dan PAUD, di samping agenda terdekat.',
      hideable: true,
      texts: [line('news.kick', 'Label kecil', 'Berita & artikel', 60), line('news.title', 'Judul', 'Kabar terbaru.')],
    },
    {
      key: 'gallery',
      label: 'Galeri',
      note: 'Empat foto atau video terbaru. Tampil bila galeri sudah berisi.',
      hideable: true,
      texts: [line('gallery.kick', 'Label kecil', 'Galeri', 60), line('gallery.title', 'Judul', 'Suasana Insan Mulia.')],
    },
    {
      key: 'ppdb',
      label: 'Ajakan PPDB',
      note: 'Blok PPDB di akhir halaman dengan tombol daftar PAUD dan SDIT.',
      hideable: true,
      texts: [
        line('ppdb.kick', 'Label kecil', 'PPDB Insan Mulia', 60),
        line('ppdb.title', 'Judul', 'Satu pendaftaran untuk PAUD dan SDIT.'),
        para('ppdb.text', 'Paragraf', 'Pilih jenjang, baca pengumuman dan biayanya, lalu isi formulir online atau datang langsung ke sekolah.'),
      ],
    },
  ];
}

function schoolSections(portal: 'sd' | 'paud'): HomeSectionDef[] {
  const short = portal === 'sd' ? 'SDIT Insan Mulia' : 'PAUD Insan Mulia';
  const name = `${short} Bululawang`;
  return [
    {
      key: 'hero',
      label: 'Bagian atas',
      note: 'Judul, paragraf, foto utama, angka, dan tombol di paling atas. Isi kartu di atas foto diambil dari Visi di halaman Profil.',
      hideable: false,
      texts: [
        line('hero.primary', 'Tombol utama', `Daftar ke ${short}`, 40),
        line('hero.secondary', 'Tombol kedua', 'Profil sekolah', 40),
        line('hero.cardLabel', 'Label kartu', 'Visi sekolah', 40),
      ],
    },
    {
      key: 'video',
      label: 'Video profil',
      note: VIDEO_NOTE,
      hideable: true,
      texts: [
        line('video.kick', 'Label kecil', 'Video profil', 60),
        line('video.title', 'Judul', `Kenali ${short} lebih dekat.`),
        para(
          'video.lead',
          'Paragraf',
          portal === 'sd'
            ? `Suasana belajar, kegiatan, dan keseharian siswa ${short} dalam satu video.`
            : `Suasana bermain, belajar, dan keseharian anak-anak ${short} dalam satu video.`,
        ),
      ],
    },
    {
      key: 'prakata',
      label: 'Prakata dan misi',
      note: 'Foto dan sambutan kepala sekolah serta misi sekolah, diisi di halaman Profil. Tampil bila prakata atau misi sudah diisi; tanpa prakata, bagian ini memuat misi saja.',
      hideable: true,
      texts: [
        line('prakata.kick', 'Label kecil', 'Prakata kepala sekolah', 60),
        line('prakata.title', 'Judul', "Assalamu'alaikum warahmatullahi wabarakatuh."),
        line('prakata.misiTitle', 'Judul daftar misi', 'Misi sekolah', 60),
        line('prakata.misiKick', 'Label kecil tanpa prakata', 'Misi sekolah', 60),
        line('prakata.misiAlt', 'Judul tanpa prakata', 'Langkah kami mewujudkan visi.'),
      ],
    },
    {
      key: 'tujuan',
      label: 'Moto dan tujuan',
      note: 'Moto dan tujuan, diisi di halaman Profil. Tampil bila salah satunya sudah diisi.',
      hideable: true,
      texts: [
        line('tujuan.motoKick', 'Label moto', 'Moto', 40),
        line('tujuan.kick', 'Label tujuan', 'Tujuan', 40),
        line('tujuan.title', 'Judul tujuan', 'Yang kami tuju bersama putra-putri Anda.'),
      ],
    },
    {
      key: 'program',
      label: 'Program belajar',
      note: 'Tiga program belajar teratas. Tampil bila sudah ada yang terbit.',
      hideable: true,
      texts: [
        line('program.kick', 'Label kecil', 'Program belajar', 60),
        line('program.title', 'Judul', "Belajar berbasis Al-Qur'an, kreatif, dan menyenangkan."),
      ],
    },
    {
      key: 'pengembangan',
      label: 'Pengembangan diri',
      note: 'Tiga kegiatan pengembangan diri teratas. Tampil bila sudah ada yang terbit.',
      hideable: true,
      texts: [line('pengembangan.kick', 'Label kecil', 'Pengembangan diri', 60), line('pengembangan.title', 'Judul', 'Bakat dan keberanian di luar kelas.')],
    },
    {
      key: 'news',
      label: 'Berita dan agenda',
      note: 'Tiga berita terbaru sekolah di samping agenda terdekat.',
      hideable: true,
      texts: [line('news.kick', 'Label kecil', `Kabar ${portal.toUpperCase()}`, 60), line('news.title', 'Judul', 'Berita & agenda terbaru.')],
    },
    {
      key: 'prestasi',
      label: 'Prestasi',
      note: 'Empat prestasi terbaru. Tampil bila sudah ada yang terbit.',
      hideable: true,
      texts: [line('prestasi.kick', 'Label kecil', 'Prestasi', 60), line('prestasi.title', 'Judul', `Capaian siswa ${short}.`)],
    },
    {
      key: 'faq',
      label: 'Tanya jawab',
      note: 'Empat pertanyaan teratas. Tampil bila sudah ada yang terbit.',
      hideable: true,
      texts: [
        line('faq.kick', 'Label kecil', 'Tanya jawab', 60),
        line('faq.title', 'Judul', 'Pertanyaan yang sering ditanyakan.'),
        para('faq.lead', 'Paragraf', 'Belum menemukan jawabannya? Tanyakan langsung kepada kami.'),
      ],
    },
    {
      key: 'ppdb',
      label: 'Ajakan PPDB',
      note: 'Blok PPDB di akhir halaman dengan tombol daftar dan WhatsApp panitia.',
      hideable: true,
      texts: [
        line('ppdb.kick', 'Label kecil', `PPDB ${short}`, 60),
        line('ppdb.title', 'Judul', 'Bergabung bersama kami.'),
        para('ppdb.text', 'Paragraf', `Baca pengumuman, biaya, dan jadwal gelombang, lalu daftar online atau datang langsung ke ${name}.`),
      ],
    },
  ];
}

const SECTIONS: Record<Portal, HomeSectionDef[]> = { yayasan: yayasanSections(), sd: schoolSections('sd'), paud: schoolSections('paud') };

/** The sections of a portal's home page, top to bottom. */
export function homeSections(portal: Portal): readonly HomeSectionDef[] {
  return SECTIONS[portal];
}

/** The hero heading and paragraph a portal shows until its Beranda card has its own. */
export function heroFallback(portal: Portal): { title: string; intro: string } {
  return HERO[portal];
}

const FALLBACKS = Object.fromEntries(
  (Object.keys(SECTIONS) as Portal[]).map((portal) => [portal, new Map(SECTIONS[portal].flatMap((section) => section.texts.map((text) => [text.key, text.fallback])))]),
) as Record<Portal, Map<string, string>>;

/** A home page text: what the school wrote, or the fallback. */
export function homeText(portal: Portal, home: HomeSettings | undefined, key: string): string {
  return home?.text[key] || FALLBACKS[portal].get(key) || '';
}

/** Whether the school keeps a section on its home page. */
export function homeShown(home: HomeSettings | undefined, section: string): boolean {
  return !home?.hidden.includes(section);
}

/** The YouTube id in a watch, short, embed, shorts or live link. */
export function youtubeId(url: string | undefined): string | null {
  if (!url) return null;
  const match = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(url);
  return match ? match[1]! : null;
}
