/**
 * The public site's pages: one list read by the browser router (routes and
 * menus) and by the server (titles, descriptions, status codes, sitemap). It
 * imports nothing, so both sides can load it.
 *
 * The Yayasan site lives at the root; each school's portal under /sd and
 * /paud. A page with `type` lists that content type; with `detail`, each entry
 * also has its own page at <page>/<slug>.
 */
export type SitePortal = 'yayasan' | 'sd' | 'paud';

export interface SitePage {
  /** Route name part: site-<portal>-<key>. */
  key: string;
  /** Path under the portal; '' is its home. */
  path: string;
  label: string;
  /** Meta description; {name} is the portal's full name. */
  description: string;
  type?: string;
  detail?: boolean;
  portals: readonly SitePortal[];
}

const ALL: readonly SitePortal[] = ['yayasan', 'sd', 'paud'];
const SCHOOLS: readonly SitePortal[] = ['sd', 'paud'];

export const SITE_PAGES = [
  { key: 'home', path: '', label: 'Beranda', description: '', portals: ALL },
  { key: 'profil', path: 'profil', label: 'Profil', description: 'Profil, visi, misi, dan sambutan {name}.', portals: ALL },
  { key: 'program', path: 'program', label: 'Program belajar', description: "Program belajar {name}: pembelajaran berbasis Al-Qur'an, kurikulum, dan kegiatan kelas.", type: 'program', detail: true, portals: SCHOOLS },
  { key: 'pengembangan', path: 'pengembangan-diri', label: 'Pengembangan diri', description: 'Tahfidz, Pildacil, dan kegiatan pengembangan diri {name}.', type: 'pengembangan', detail: true, portals: SCHOOLS },
  { key: 'prestasi', path: 'prestasi', label: 'Prestasi', description: 'Prestasi siswa {name}.', type: 'prestasi', portals: ALL },
  { key: 'faq', path: 'tanya-jawab', label: 'Tanya jawab', description: 'Pertanyaan yang sering ditanyakan tentang {name}.', type: 'faq', portals: SCHOOLS },
  { key: 'fasilitas', path: 'fasilitas', label: 'Fasilitas', description: 'Sarana belajar dan lingkungan {name}.', type: 'fasilitas', portals: ALL },
  { key: 'guru', path: 'guru', label: 'Guru & staf', description: 'Pendidik dan tenaga kependidikan {name}.', type: 'guru', portals: ALL },
  { key: 'berita', path: 'berita', label: 'Berita & artikel', description: 'Berita dan artikel terbaru dari {name}.', type: 'berita', detail: true, portals: ALL },
  { key: 'agenda', path: 'agenda', label: 'Agenda', description: 'Agenda kegiatan {name}.', type: 'agenda', portals: ALL },
  { key: 'galeri', path: 'galeri', label: 'Galeri', description: 'Foto dan video kegiatan {name}.', type: 'galeri', portals: ALL },
  { key: 'dokumen', path: 'dokumen', label: 'Download dokumen', description: 'Brosur, formulir, dan dokumen resmi {name}.', type: 'dokumen', portals: ALL },
  { key: 'kontak', path: 'kontak', label: 'Kontak', description: 'Alamat, telepon, WhatsApp, dan lokasi {name}.', portals: ALL },
  { key: 'ppdb', path: 'ppdb', label: 'PPDB', description: 'Penerimaan peserta didik baru SDIT dan PAUD Insan Mulia Bululawang: biaya, jadwal, dan pendaftaran online.', portals: ['yayasan'] },
  // One address per school, short enough to send in a WhatsApp message: the announcement, then its form.
  { key: 'ppdb-paud', path: 'ppdb/paud', label: 'PPDB PAUD Insan Mulia', description: 'Pendaftaran KB, TK A, dan TK B PAUD Insan Mulia Bululawang: biaya per gelombang, jadwal, dan formulir online.', portals: ['yayasan'] },
  { key: 'ppdb-sd', path: 'ppdb/sd', label: 'PPDB SDIT Insan Mulia', description: 'Pendaftaran kelas 1 dan pindahan SDIT Insan Mulia Bululawang: biaya per gelombang, jadwal, dan formulir online.', portals: ['yayasan'] },
  { key: 'daftar-paud', path: 'ppdb/paud/daftar', label: 'Formulir PPDB PAUD Insan Mulia', description: 'Formulir pendaftaran online PAUD Insan Mulia Bululawang: isi data anak dan unggah berkas dari HP.', portals: ['yayasan'] },
  { key: 'daftar-sd', path: 'ppdb/sd/daftar', label: 'Formulir PPDB SDIT Insan Mulia', description: 'Formulir pendaftaran online SDIT Insan Mulia Bululawang: isi data anak dan unggah berkas dari HP.', portals: ['yayasan'] },
] as const satisfies readonly SitePage[];

export type SitePageKey = (typeof SITE_PAGES)[number]['key'];

export const SITE_PORTAL_NAMES: Record<SitePortal, { name: string; short: string }> = {
  yayasan: { name: 'Yayasan Pendidikan Islam Terpadu Insan Mulia', short: 'Insan Mulia' },
  sd: { name: 'SDIT Insan Mulia Bululawang', short: 'SDIT Insan Mulia' },
  paud: { name: 'PAUD Insan Mulia Bululawang', short: 'PAUD Insan Mulia' },
};

export function sitePages(portal: SitePortal): SitePage[] {
  return SITE_PAGES.filter((page) => (page.portals as readonly SitePortal[]).includes(portal));
}

export function sitePage(portal: SitePortal, key: string): SitePage | undefined {
  return sitePages(portal).find((page) => page.key === key);
}

/** The address of a portal's page, or of one entry on it. */
export function sitePath(portal: SitePortal, path = '', slug?: string): string {
  return `/${[portal === 'yayasan' ? '' : portal, path, slug ?? ''].filter(Boolean).join('/')}`;
}

/** Where an entry of a type is read: its own page when the type has one, else the page that lists it. */
export function entryPath(portal: SitePortal, type: string, slug: string): string | undefined {
  const page = sitePages(portal).find((candidate) => candidate.type === type);
  if (!page) return undefined;
  return page.detail ? sitePath(portal, page.path, slug) : sitePath(portal, page.path);
}

/** The portal an address belongs to: /sd and /paud and what is under them are the schools', the rest the Yayasan's. */
export function portalOfPath(pathname: string): SitePortal {
  const first = pathname.split('/')[1];
  return first === 'sd' || first === 'paud' ? first : 'yayasan';
}

/** The Yayasan home keeps the name `home`, which the admin's links back to the site use. */
export const siteRouteName = (portal: SitePortal, key: string, detail = false) =>
  portal === 'yayasan' && key === 'home' && !detail ? 'home' : `site-${portal}-${key}${detail ? '-entry' : ''}`;

export interface SiteMatch {
  portal: SitePortal;
  page: SitePage;
  slug?: string;
}

/** Which public page an address is, if any. Trailing slashes are not addresses of their own. */
export function matchSitePath(pathname: string): SiteMatch | undefined {
  const parts = pathname.split('/').filter(Boolean);
  if (pathname !== '/' && pathname.endsWith('/')) return undefined;
  const portal: SitePortal = parts[0] === 'sd' || parts[0] === 'paud' ? parts.shift() as SitePortal : 'yayasan';
  const pages = sitePages(portal);
  const exact = pages.find((candidate) => candidate.path === parts.join('/'));
  if (exact) return { portal, page: exact };
  if (parts.length !== 2) return undefined;
  const page = pages.find((candidate) => candidate.path === parts[0]);
  return page?.detail && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[1]!) ? { portal, page, slug: parts[1] } : undefined;
}
