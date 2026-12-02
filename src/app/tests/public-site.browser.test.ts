/// <reference lib="dom" />
import { createApp, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.vue';
import router from '../router';
import { app as serverApp } from '../server';
import { emptySettings, type Portal, type PortalSettings } from '../../features/content/web';
import { emptyPpdbSettings, type PpdbSettings } from '../../features/ppdb/web';
import { getDatabase, seed } from '../../shared/database';
import { closeEventStreams } from '../../shared/realtime';
import { csrfHeaders, issueCsrf } from '../../shared/security/tests/helpers';
import { forgetPortals } from '../site/site';
import { grantAdmin, signUp, type Persona } from './personas';

/**
 * A visitor on the public site, against the real server: what the schools
 * publish in the admin shows on the Yayasan and portal pages, drafts and
 * unknown addresses do not, and the gallery and PPDB pages work by hand.
 * All content here is made up for the test.
 */
let container: HTMLDivElement;
let application: { unmount(): void } | undefined;
let pending: Set<Promise<unknown>>;
let admin: Persona;

function track<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise);
  void promise.finally(() => pending.delete(promise)).catch(() => undefined);
  return promise;
}

class QuietEventSource extends EventTarget {
  readyState = 0;
  close(): void {
    this.readyState = 2;
  }
}

// The visitor's browser: no cookies, every request answered by the real app.
function installVisitorFetch(): void {
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    track(
      (async () => {
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://nara.test');
        return serverApp.request(url.pathname + url.search, { method: init?.method ?? 'GET', headers: init?.headers });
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

/** Waits for a lazily loaded page: a click resolves its route only once the page's code arrives. */
async function until(condition: () => boolean): Promise<void> {
  for (let round = 0; round < 200 && !condition(); round += 1) await new Promise((resolve) => setTimeout(resolve, 10));
  await settle();
}

async function visit(path: string): Promise<void> {
  await router.push(path);
  await router.isReady();
  if (!application) {
    const mounted = createApp(App).use(router);
    mounted.mount(container);
    application = mounted;
  }
  await settle();
}

async function adminSend(method: string, path: string, body: unknown): Promise<Response> {
  const csrf = await issueCsrf(serverApp, admin.cookie);
  const response = await serverApp.request(`/api/content${path}`, {
    method,
    headers: csrfHeaders(csrf, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  expect(response.status, `${method} ${path}: ${await response.clone().text()}`).toBeLessThan(300);
  return response;
}

function publish(portal: Portal, type: string, entry: Record<string, unknown>): Promise<Response> {
  return adminSend('POST', `/${portal}/${type}`, { status: 'published', ...entry });
}

async function saveSettings(portal: Portal, change: (settings: PortalSettings) => void): Promise<void> {
  const settings = emptySettings();
  change(settings);
  await adminSend('PUT', `/${portal}/settings`, { settings, revision: 0 });
}

async function savePpdb(change: (settings: PpdbSettings) => void): Promise<void> {
  const settings = emptyPpdbSettings();
  change(settings);
  const csrf = await issueCsrf(serverApp, admin.cookie);
  const response = await serverApp.request('/api/ppdb/settings', {
    method: 'PUT',
    headers: csrfHeaders(csrf, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ settings, revision: 0 }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
}

const text = () => container.textContent ?? '';

beforeEach(async () => {
  seed();
  getDatabase().prepare('DELETE FROM content_entries').run();
  getDatabase().prepare('DELETE FROM portal_settings').run();
  getDatabase().prepare('DELETE FROM ppdb_settings').run();
  container = document.createElement('div');
  document.body.append(container);
  application = undefined;
  pending = new Set();
  admin = await signUp('Admin Situs');
  grantAdmin(admin.id);
  forgetPortals();
  installVisitorFetch();
  vi.stubGlobal('EventSource', QuietEventSource);
});

afterEach(async () => {
  application?.unmount();
  application = undefined;
  closeEventStreams();
  await settle();
  container.remove();
  vi.unstubAllGlobals();
  await router.push('/admin/masuk');
});

describe('the public site', () => {
  it('shows both schools’ published news on the Yayasan home, with their level, and opens an article', async () => {
    await saveSettings('yayasan', (settings) => {
      settings.heroTitle = 'Anak yang *cinta Al-Qur’an.*';
    });
    await publish('sd', 'berita', { title: 'Lomba tahfidz antar kelas', summary: 'Diikuti semua kelas.', body: '<p>Para siswa membaca hafalan juz 30.</p>', fields: { category: 'Keagamaan' } });
    await publish('paud', 'berita', { title: 'Kunjungan kampus ke Malang', summary: 'Siswa kelas 12 berkunjung.' });
    await publish('paud', 'berita', { title: 'Draf yang belum siap', status: 'draft' });

    await visit('/');
    const accent = container.querySelector('.hero h1 em');
    expect(accent?.textContent).toBe('cinta Al-Qur’an.');
    expect(container.querySelector('.hero h1')?.textContent).not.toContain('*');
    expect(text()).toContain('Lomba tahfidz antar kelas');
    expect(text()).toContain('Kunjungan kampus ke Malang');
    expect(text()).not.toContain('Draf yang belum siap');
    const sdCard = [...container.querySelectorAll<HTMLAnchorElement>('a.s-news')].find((card) => card.textContent?.includes('Lomba tahfidz'));
    expect(sdCard?.querySelector('.s-lvl')?.textContent).toBe('SD');
    expect(sdCard?.getAttribute('href')).toBe('/sd/berita/lomba-tahfidz-antar-kelas');

    sdCard?.click();
    await until(() => router.currentRoute.value.path !== '/');
    expect(router.currentRoute.value.path).toBe('/sd/berita/lomba-tahfidz-antar-kelas');
    expect(container.querySelector('.site')?.classList.contains('site--sd')).toBe(true);
    expect(container.querySelector('h1')?.textContent).toBe('Lomba tahfidz antar kelas');
    expect(container.querySelector('.ep-body')?.textContent).toContain('Para siswa membaca hafalan juz 30.');
    expect(document.title).toBe('Lomba tahfidz antar kelas | SDIT Insan Mulia');
  });

  it('builds a school home from its settings and entries, and keeps school-only pages off the Yayasan', async () => {
    await saveSettings('paud', (settings) => {
      settings.visi = 'Generasi cerdas, kreatif dan mandiri.';
      settings.misi = ['Menanamkan cinta Al-Qur’an.', 'Menumbuhkan kemandirian.'];
      settings.tujuan = ['Hafal surat pendek juz 30.'];
      settings.moto = 'Profesional, syar’i dan biaya terjangkau';
      settings.prakata = { name: 'Ustadzah Contoh', role: 'Kepala sekolah', photoId: null, body: '<p>Selamat datang di sekolah kami.</p>' };
    });
    await publish('paud', 'faq', { title: 'Berapa usia masuk KB?', body: '<p>Mulai usia 2 tahun.</p>' });
    await publish('paud', 'pengembangan', { title: 'Pildacil', summary: 'Latihan berbicara di depan umum.' });

    await visit('/paud');
    expect(container.querySelector('.sh-card b')?.textContent).toBe('Generasi cerdas, kreatif dan mandiri.');
    expect(container.querySelector('.sh-prakata')?.textContent).toContain('Selamat datang di sekolah kami.');
    expect([...container.querySelectorAll('.sh-misi li')].map((item) => item.textContent)).toEqual(['01Menanamkan cinta Al-Qur’an.', '02Menumbuhkan kemandirian.']);
    expect(container.querySelector('.sh-moto')?.textContent).toBe('Profesional, syar’i dan biaya terjangkau');
    expect(container.querySelector('.sh-tujuan')?.textContent).toContain('Hafal surat pendek juz 30.');
    expect(text()).toContain('Pildacil');
    expect(text()).toContain('Berapa usia masuk KB?');
    expect(text()).toContain('Mulai usia 2 tahun.');

    await visit('/paud/pengembangan-diri');
    expect(container.querySelector('a.lp-eks')?.getAttribute('href')).toBe('/paud/pengembangan-diri/pildacil');
    expect(text()).toContain('Pildacil');

    await visit('/pengembangan-diri');
    expect(container.querySelector('[data-testid="not-found-page"]')).not.toBeNull();
  });

  it('plays the profile video on a home page once the visitor asks, and shows nothing while no link is set', async () => {
    await visit('/sd');
    expect(container.querySelector('.pv')).toBeNull();

    await saveSettings('yayasan', (settings) => {
      settings.video.url = 'https://www.youtube.com/watch?v=abcdefghijk';
      settings.home.text['video.title'] = 'Sehari di Insan Mulia.';
    });
    forgetPortals();
    await visit('/');
    expect(container.querySelector('.pv h2')?.textContent).toBe('Sehari di Insan Mulia.');
    expect(container.querySelector('.pv .s-kick')?.textContent).toBe('Video profil');
    // YouTube is not contacted for the player until play is pressed.
    expect(container.querySelector('.pv iframe')).toBeNull();
    expect(container.querySelector<HTMLImageElement>('.pv-poster img')?.src).toBe('https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg');
    container.querySelector<HTMLButtonElement>('.pv-poster')!.click();
    await settle();
    expect(container.querySelector<HTMLIFrameElement>('.pv iframe')?.src).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0');
  });

  it('shows the words the school wrote for a home page section, and leaves out a section it took off', async () => {
    await publish('paud', 'faq', { title: 'Berapa usia masuk KB?', body: '<p>Mulai usia 2 tahun.</p>' });
    await saveSettings('paud', (settings) => {
      settings.home.hidden = ['faq'];
      settings.home.text = { 'news.title': 'Cerita dari PAUD.', 'hero.primary': 'Gabung sekarang', 'ppdb.title': 'Ayo bermain dan belajar di sini.' };
    });
    await saveSettings('yayasan', (settings) => {
      settings.home.hidden = ['schools', 'ppdb'];
      settings.home.text = { 'hero.cardLabel': 'Pegangan kami', 'about.guruTitle': 'Para pendidik' };
    });

    await visit('/paud');
    expect(text()).toContain('Cerita dari PAUD.');
    expect(text()).not.toContain('Berita & agenda terbaru.');
    expect(container.querySelector('.hero-cta a')?.textContent?.trim()).toBe('Gabung sekarang');
    expect(container.querySelector('.s-ppdb h2')?.textContent).toBe('Ayo bermain dan belajar di sini.');
    expect(text()).not.toContain('Berapa usia masuk KB?');

    await visit('/');
    expect(container.querySelector('.yh-portals')).toBeNull();
    expect(container.querySelector('.s-ppdb')).toBeNull();
    expect(container.querySelector('.yh-moto-k')?.textContent).toBe('Pegangan kami');
    expect(text()).toContain('Para pendidik');
    // A text the school left alone keeps its wording.
    expect(text()).toContain('Kabar terbaru.');
  });

  it('heads the other pages, the PPDB announcement and the form with the words the school wrote', async () => {
    await saveSettings('sd', (settings) => {
      settings.pages.text = {
        'galeri.title': 'Dokumentasi kegiatan',
        'galeri.intro': 'Foto dari kelas dan lapangan.',
        'kontak.title': 'Mampir ke sekolah.',
        'ppdb.title': 'Ayo sekolah di SDIT.',
        'ppdb.askTitle': 'Tanya panitia dulu?',
        'ppdb.feesTitle': 'Biaya tahun ini.',
        'ppdb.offlineTitle': 'Ke sekolah',
        'daftar.title': 'Isi formulirnya di sini.',
      };
    });
    await savePpdb((settings) => {
      settings.levels.sd.contacts = [{ name: 'Panitia SD', phone: '6281100000001' }];
      settings.levels.sd.waves = [{ name: 'Gelombang 1', start: '2099-01-20', end: '2099-02-20', fees: [{ label: 'Pendaftaran', amount: 150_000 }] }];
      settings.levels.sd.offline = ['Datang ke kantor sekolah.'];
    });

    await visit('/sd/galeri');
    expect(container.querySelector('h1')?.textContent).toBe('Dokumentasi kegiatan');
    expect(text()).toContain('Foto dari kelas dan lapangan.');
    expect(document.title).toContain('Dokumentasi kegiatan');
    // Another page the school left alone keeps its wording.
    await visit('/sd/prestasi');
    expect(container.querySelector('h1')?.textContent).toBe('Prestasi');

    await visit('/sd/kontak');
    expect(container.querySelector('h1')?.textContent).toBe('Mampir ke sekolah.');

    await visit('/ppdb/sd');
    expect(container.querySelector('h1')?.textContent).toBe('Ayo sekolah di SDIT.');
    expect(text()).toContain('Tanya panitia dulu?');
    expect(text()).toContain('Biaya tahun ini.');
    expect(text()).not.toContain('Biaya per gelombang.');
    expect(text()).toContain('Ke sekolah');
    // A heading the school left alone keeps its wording.
    expect(text()).toContain('Cara mendaftar');

    await visit('/ppdb/sd/daftar');
    expect(container.querySelector('h1')?.textContent).toBe('Isi formulirnya di sini.');

    // PAUD wrote nothing: its pages keep their own wording.
    await visit('/ppdb/paud');
    expect(container.querySelector('h1')?.textContent).toBe('Penerimaan peserta didik baru PAUD Insan Mulia.');
  });

  it('answers an unpublished article address with the 404 page', async () => {
    await publish('sd', 'berita', { title: 'Masih draf', status: 'draft' });

    await visit('/sd/berita/masih-draf');
    expect(container.querySelector('[data-testid="not-found-page"]')).not.toBeNull();
    expect(text()).not.toContain('Masih draf');
  });

  it('opens a gallery item in the lightbox, steps through it, and closes it', async () => {
    await publish('yayasan', 'galeri', { title: 'Manasik haji', date: '2026-10-01' });
    await publish('sd', 'galeri', { title: 'Latihan pramuka', date: '2026-09-01', fields: { video: 'https://youtu.be/dQw4w9WgXcQ' } });

    await visit('/galeri');
    const items = container.querySelectorAll<HTMLButtonElement>('.lp-gal-item');
    expect(items).toHaveLength(2);
    items[0]!.click();
    await settle();
    const dialog = document.querySelector<HTMLDialogElement>('dialog.lb');
    expect(dialog?.open).toBe(true);
    expect(dialog?.textContent).toContain('Manasik haji');

    dialog?.querySelector<HTMLButtonElement>('button[aria-label="Berikutnya"]')?.click();
    await settle();
    expect(dialog?.textContent).toContain('Latihan pramuka');
    expect(dialog?.querySelector('iframe')?.getAttribute('src')).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

    dialog?.querySelector<HTMLButtonElement>('button[aria-label="Tutup"]')?.click();
    await settle();
    expect(dialog?.open).toBe(false);
  });

  it('shows a video with no photo by its YouTube thumbnail, on the home page as on the gallery', async () => {
    await publish('sd', 'galeri', { title: 'Latihan pramuka', date: '2026-09-01', fields: { video: 'https://youtu.be/dQw4w9WgXcQ' } });
    const thumbnail = 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg';

    await visit('/');
    expect(container.querySelector('.yh-gal-item img')?.getAttribute('src')).toBe(thumbnail);
    expect(container.querySelector('.yh-gal-item .s-play')).not.toBeNull();

    await visit('/galeri');
    expect(container.querySelector('.lp-gal-item img')?.getAttribute('src')).toBe(thumbnail);
  });

  it('switches the PPDB announcement between the schools, each with its own fees and committee', async () => {
    await savePpdb((settings) => {
      settings.academicYear = '2027/2028';
      settings.levels.paud.open = true;
      settings.levels.paud.contacts = [{ name: 'Panitia PAUD', phone: '6281100000002' }];
      settings.levels.paud.waves = [{ name: 'Gelombang 1', start: '2099-01-20', end: '2099-02-20', fees: [{ label: 'Pendaftaran', amount: 0 }, { label: 'Infaq', amount: 200_000 }] }];
      settings.levels.sd.contacts = [{ name: 'Panitia SD', phone: '6281100000001' }];
    });

    // Each school's announcement has its own address; the school switch moves between them.
    await visit('/ppdb/sd');
    expect(text()).toContain('PPDB tahun ajaran 2027/2028');
    expect(text()).toContain('Pendaftaran online belum dibuka.');
    expect(container.querySelector('.pd-status a[href*="/daftar"]')).toBeNull();
    expect(container.querySelector<HTMLAnchorElement>('.pd-status a[href^="https://wa.me/"]')?.href).toContain('https://wa.me/6281100000001');

    const paudLink = [...container.querySelectorAll<HTMLAnchorElement>('.pd-levels a')].find((link) => link.textContent?.includes('PAUD'));
    expect(paudLink?.getAttribute('href')).toBe('/ppdb/paud');
    paudLink?.click();
    await settle();
    expect(router.currentRoute.value.path).toBe('/ppdb/paud');
    const current = container.querySelector('.pd-levels a[aria-current="page"]');
    expect(current?.textContent).toContain('PAUD');
    expect(container.querySelector<HTMLAnchorElement>('.pd-status a[href^="https://wa.me/"]')?.href).toContain('https://wa.me/6281100000002');
    // Daftar opens this school's form directly.
    expect(container.querySelector('.pd-status a[href*="/daftar"]')?.getAttribute('href')).toBe('/ppdb/paud/daftar');
    // Bagikan passes this school's link on; without a share sheet, through WhatsApp.
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    [...container.querySelectorAll<HTMLButtonElement>('.pd-status button')].find((button) => button.textContent?.includes('Bagikan'))!.click();
    await settle();
    const shared = new URL(String(opened.mock.calls[0]![0]));
    expect(shared.origin).toBe('https://wa.me');
    expect(shared.searchParams.get('text')).toMatch(/^Pendaftaran PAUD Insan Mulia Bululawang tahun ajaran 2027\/2028 sudah dibuka\. .+ http:\/\/\S+\/ppdb\/paud$/);
    const wave = container.querySelector('.pd-wave');
    expect(wave?.textContent).toContain('Gelombang 1');
    expect(wave?.textContent).toContain('Gratis');
    expect(wave?.textContent).toContain('Rp200.000');
  });
});
