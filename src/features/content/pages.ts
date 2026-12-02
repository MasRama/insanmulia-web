import type { Portal } from './contract';
import type { HomeSectionDef, HomeTextDef } from './home';

/**
 * The words on a portal's other public pages, as the school edits them: each
 * page's heading and intro, the headings of its parts, and, on a school
 * portal, its PPDB announcement and registration form. A text the school
 * leaves empty shows its `fallback`. Entries, the PPDB announcement itself
 * and the settings fill the rest of each page; buttons, form labels and
 * messages stay as the site writes them. Like `home.ts`, this file imports
 * nothing at run time.
 */
export interface PageTexts {
  text: Record<string, string>;
}

const line = (key: string, label: string, fallback: string, max = 120): HomeTextDef => ({ key, label, fallback, max });
const para = (key: string, label: string, fallback: string, max = 400): HomeTextDef => ({ key, label, fallback, max, multiline: true });

const NAMES: Record<Portal, { name: string; short: string }> = {
  yayasan: { name: 'Yayasan Pendidikan Islam Terpadu Insan Mulia', short: 'Insan Mulia' },
  sd: { name: 'SDIT Insan Mulia Bululawang', short: 'SDIT Insan Mulia' },
  paud: { name: 'PAUD Insan Mulia Bululawang', short: 'PAUD Insan Mulia' },
};

/** A list page: its heading and the paragraph under it. */
function listPage(key: string, label: string, intro: string, note: string): HomeSectionDef {
  return { key, label: `Halaman ${label}`, note, hideable: false, texts: [line(`${key}.title`, 'Judul', label, 60), para(`${key}.intro`, 'Paragraf pembuka', intro, 300)] };
}

function sections(portal: Portal): HomeSectionDef[] {
  const { name, short } = NAMES[portal];
  const school = portal !== 'yayasan';
  const list: HomeSectionDef[] = [
    {
      key: 'profil',
      label: 'Halaman Profil',
      note: 'Isi halaman diambil dari kartu Profil, Visi, misi, tujuan, dan moto, serta Prakata. Paragraf pembuka yang dikosongkan memakai Slogan singkat.',
      hideable: false,
      texts: [
        line('profil.kick', 'Label kecil', 'Profil', 40),
        line('profil.title', 'Judul', name),
        para('profil.intro', 'Paragraf pembuka', '', 300),
        line('profil.visiKick', 'Label visi', 'Visi', 40),
        line('profil.misiKick', 'Label misi', 'Misi', 40),
        line('profil.tujuanKick', 'Label tujuan', 'Tujuan', 40),
        line('profil.motoKick', 'Label moto', 'Moto', 40),
        line('profil.prakataKick', 'Label sambutan', school ? 'Prakata kepala sekolah' : 'Sambutan ketua yayasan', 60),
        ...(school
          ? []
          : [
              line('profil.schoolsKick', 'Label kecil bagian sekolah', 'Di bawah yayasan', 60),
              line('profil.schoolsTitle', 'Judul bagian sekolah', 'Dua sekolah, satu keluarga.'),
              line('profil.ppdbTitle', 'Kotak PPDB: judul', 'PPDB', 40),
              line('profil.ppdbText', 'Kotak PPDB: keterangan', 'Biaya, jadwal, dan pendaftaran online', 160),
              line('profil.kontakTitle', 'Kotak Kontak: judul', 'Kontak', 40),
              line('profil.kontakText', 'Kotak Kontak: keterangan', 'Alamat dan lokasi di Bululawang', 160),
            ]),
      ],
    },
  ];
  if (school) {
    list.push(
      listPage('program', 'Program belajar', `Program belajar ${name}: pembelajaran berbasis Al-Qur'an, kurikulum, dan kegiatan kelas.`, 'Daftar program belajar yang terbit.'),
      listPage('pengembangan', 'Pengembangan diri', `Tahfidz, Pildacil, dan kegiatan pengembangan diri ${name}.`, 'Daftar kegiatan pengembangan diri yang terbit.'),
    );
  }
  list.push(listPage('prestasi', 'Prestasi', `Prestasi siswa ${name}.`, 'Daftar prestasi yang terbit.'));
  if (school) list.push(listPage('faq', 'Tanya jawab', `Pertanyaan yang sering ditanyakan tentang ${name}.`, 'Daftar tanya jawab yang terbit.'));
  list.push(
    listPage('fasilitas', 'Fasilitas', `Sarana belajar dan lingkungan ${name}.`, 'Daftar fasilitas yang terbit.'),
    listPage('guru', 'Guru & staf', `Pendidik dan tenaga kependidikan ${name}.`, 'Daftar guru dan staf yang terbit.'),
    listPage('berita', 'Berita & artikel', `Berita dan artikel terbaru dari ${name}.`, 'Daftar berita yang terbit.'),
    listPage('agenda', 'Agenda', `Agenda kegiatan ${name}.`, 'Agenda yang akan datang.'),
    listPage('galeri', 'Galeri', `Foto dan video kegiatan ${name}.`, 'Foto dan video galeri yang terbit.'),
    listPage('dokumen', 'Download dokumen', `Brosur, formulir, dan dokumen resmi ${name}.`, 'Dokumen yang terbit untuk diunduh.'),
    {
      key: 'kontak',
      label: 'Halaman Kontak',
      note: 'Alamat, nomor, dan peta diambil dari kartu Kontak dan lokasi.',
      hideable: false,
      texts: [
        line('kontak.kick', 'Label kecil', 'Kontak', 40),
        line('kontak.title', 'Judul', `Hubungi ${short}.`),
        para('kontak.intro', 'Paragraf pembuka', 'Datang langsung, telepon, atau kirim pesan WhatsApp. Kami senang membantu.', 300),
      ],
    },
  );
  if (school) {
    list.push(
      {
        key: 'ppdb',
        label: 'Halaman PPDB',
        note: `Pengumuman PPDB ${short} (tautan yang dibagikan lewat WhatsApp). Biaya, gelombang, langkah daftar, rekening, dan narahubung diisi di Pengaturan PPDB.`,
        hideable: false,
        texts: [
          line('ppdb.title', 'Judul', `Penerimaan peserta didik baru ${short}.`),
          line('ppdb.feesKick', 'Biaya: label kecil', 'Biaya pendidikan', 60),
          line('ppdb.feesTitle', 'Biaya: judul', 'Biaya per gelombang.'),
          line('ppdb.waysKick', 'Cara mendaftar: label kecil', 'Cara mendaftar', 60),
          line('ppdb.onlineTitle', 'Cara mendaftar: judul online', 'Online', 40),
          line('ppdb.offlineTitle', 'Cara mendaftar: judul datang langsung', 'Datang langsung', 40),
          line('ppdb.bringTitle', 'Judul berkas yang dibawa', 'Berkas yang dibawa', 60),
          line('ppdb.hoursTitle', 'Judul waktu pelayanan', 'Waktu pelayanan', 60),
          line('ppdb.aboutKick', 'Mengenal sekolah: label kecil', 'Mengenal sekolah', 60),
          line('ppdb.aboutTitle', 'Mengenal sekolah: judul', `Kenapa ${short}?`),
          line('ppdb.programTitle', 'Judul daftar program', 'Program pembelajaran', 60),
          line('ppdb.fasilitasTitle', 'Judul daftar fasilitas', 'Fasilitas pembelajaran', 60),
          line('ppdb.pengembanganTitle', 'Judul daftar pengembangan diri', 'Pengembangan diri', 60),
          line('ppdb.askKick', 'Narahubung: label kecil', 'Narahubung', 60),
          line('ppdb.askTitle', 'Narahubung: judul', 'Ada yang ingin ditanyakan?'),
          para('ppdb.askText', 'Narahubung: paragraf', 'Panitia PPDB siap membantu lewat WhatsApp.', 300),
          line('ppdb.faqKick', 'Tanya jawab: label kecil', 'Tanya jawab', 60),
          line('ppdb.faqTitle', 'Tanya jawab: judul', 'Pertanyaan seputar PPDB.'),
          line('ppdb.ctaKick', 'Ajakan daftar: label kecil', 'Formulir online', 60),
          line('ppdb.ctaTitle', 'Ajakan daftar: judul', 'Daftarkan putra-putri Anda sekarang.'),
          para(
            'ppdb.ctaText',
            'Ajakan daftar: paragraf',
            'Isi formulir sesuai Kartu Keluarga dan akta kelahiran. Setelah terkirim, Anda mendapat nomor pendaftaran untuk konfirmasi ke panitia.',
          ),
        ],
      },
      {
        key: 'daftar',
        label: 'Halaman formulir pendaftaran',
        note: `Kepala halaman dan kotak samping formulir ${short}. Isian formulir dan daftar berkas mengikuti syarat PPDB.`,
        hideable: false,
        texts: [
          line('daftar.title', 'Judul', `Formulir pendaftaran ${short}.`),
          para('daftar.intro', 'Paragraf pembuka', 'Isi sesuai Kartu Keluarga dan akta kelahiran anak, lalu unggah berkasnya dari HP. Sekitar 15 menit.', 300),
          line('daftar.prepTitle', 'Kotak persiapan: judul', 'Siapkan dulu', 60),
          para('daftar.prepNote', 'Kotak persiapan: catatan', 'Foto dengan HP sudah cukup, asal tulisannya terbaca. PDF juga bisa, paling besar 5 MB per berkas.', 300),
          line('daftar.payTitle', 'Kotak biaya: judul', 'Biaya pendaftaran', 60),
          line('daftar.helpTitle', 'Kotak bantuan: judul', 'Butuh bantuan?', 60),
        ],
      },
    );
  }
  return list;
}

const SECTIONS: Record<Portal, HomeSectionDef[]> = { yayasan: sections('yayasan'), sd: sections('sd'), paud: sections('paud') };

/** The editable parts of a portal's other pages, in the order of its menu. */
export function pageSections(portal: Portal): readonly HomeSectionDef[] {
  return SECTIONS[portal];
}

const FALLBACKS = Object.fromEntries(
  (Object.keys(SECTIONS) as Portal[]).map((portal) => [portal, new Map(SECTIONS[portal].flatMap((section) => section.texts.map((text) => [text.key, text.fallback])))]),
) as Record<Portal, Map<string, string>>;

/** A page text: what the school wrote, or the fallback. */
export function pageText(portal: Portal, pages: PageTexts | undefined, key: string): string {
  return pages?.text[key] || FALLBACKS[portal].get(key) || '';
}
