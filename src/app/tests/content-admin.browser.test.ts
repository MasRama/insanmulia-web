/// <reference lib="dom" />
import { createApp, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.vue';
import router from '../router';
import { app as serverApp } from '../server';
import { useAuthSession } from '../../features/auth/web';
import type { PortalSettings } from '../../features/content/web';
import { seed } from '../../shared/database';
import { closeEventStreams } from '../../shared/realtime';
import { mergeResponseCookies } from '../../shared/security/tests/helpers';
import { grantRole, signUp } from './personas';

/**
 * A portal editor writing in the real admin, against the real server: the
 * entry form shows only what the type holds, says when a photo is missing,
 * and a saved entry turns up in its list and on the public site.
 */
let container: HTMLDivElement;
let application: { unmount(): void } | undefined;
let tabCookie = '';
let pending: Set<Promise<unknown>>;

function track<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise);
  void promise.finally(() => pending.delete(promise)).catch(() => undefined);
  return promise;
}

/** Live updates are covered by live-browser.test.ts; here the stream simply stays quiet. */
class QuietEventSource extends EventTarget {
  readyState = 0;
  close(): void {
    this.readyState = 2;
  }
}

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
  for (let round = 0; round < 12; round += 1) {
    if (pending.size > 0) await Promise.allSettled([...pending]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await nextTick();
  }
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

async function sdEditor() {
  const editor = await signUp('Editor SD');
  grantRole(editor.id, 'editor-sd');
  return editor;
}

function field(label: string): HTMLInputElement | HTMLTextAreaElement {
  const box = [...container.querySelectorAll('.im-field')].find((candidate) => candidate.querySelector('.im-field-label')?.textContent?.replace(' *', '').trim() === label);
  if (!box) throw new Error(`No field labelled ${label}`);
  return box.querySelector('input, textarea')!;
}

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

beforeEach(async () => {
  seed();
  container = document.createElement('div');
  document.body.append(container);
  application = undefined;
  tabCookie = '';
  pending = new Set();
  installTabFetch();
  vi.stubGlobal('EventSource', QuietEventSource);
  await useAuthSession().refresh();
  await router.push('/');
  await router.isReady();
});

afterEach(async () => {
  application?.unmount();
  closeEventStreams();
  await settle();
  container.remove();
  for (const layer of document.querySelectorAll('.im-dialog-layer')) layer.remove();
  tabCookie = '';
  await useAuthSession().refresh();
  vi.unstubAllGlobals();
});

describe('portal content in the admin', () => {
  it('writes and publishes a news entry that shows in the list and on the site', async () => {
    const editor = await sdEditor();
    await openTab(editor.cookie, '/admin/sd/berita/baru');
    expect(router.currentRoute.value.name).toBe('portal-sd-new');

    // Only the parts a news entry has, with the missing photo said plainly.
    expect(field('Judul')).toBeTruthy();
    // The editor is a lazy chunk, and a cold runner can take longer than settle() to load it.
    await vi.waitFor(() => expect(container.querySelector('[role="toolbar"]')?.getAttribute('aria-label')).toBe('Format Isi berita'), { timeout: 5000 });
    expect(container.textContent).toContain('Belum ada gambar, unggah sekarang');
    expect(() => field('Pelatih')).toThrow();

    type(field('Judul'), 'Wisuda Tahfidz Angkatan Ketiga');
    type(field('Ringkasan'), 'Dua puluh santri menuntaskan hafalan 30 juz.');
    container.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="false"]')!.click();
    await settle();
    expect(container.querySelector('button[type="submit"]')?.textContent).toContain('Simpan & terbitkan');

    container.querySelector<HTMLFormElement>('form.ee')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    expect(router.currentRoute.value.name).toBe('portal-sd-entry');
    const id = router.currentRoute.value.params.id as string;

    await router.push('/admin/sd/berita');
    await settle();
    const row = container.querySelector(`[data-entry-id="${id}"]`);
    expect(row?.textContent).toContain('Wisuda Tahfidz Angkatan Ketiga');
    expect(row?.textContent).toContain('Terbit');

    const site = (await (await serverApp.request('/api/site/sd/berita')).json()) as { data: { items: { title: string; image: unknown }[] } };
    expect(site.data.items.map((item) => item.title)).toContain('Wisuda Tahfidz Angkatan Ketiga');
    expect(site.data.items.find((item) => item.title === 'Wisuda Tahfidz Angkatan Ketiga')?.image).toBeNull();
  });

  it('shows the editor the pages of its site, in the order the site shows them', async () => {
    const editor = await sdEditor();
    await openTab(editor.cookie, '/admin');
    expect(router.currentRoute.value.name).toBe('dashboard');

    const pages = [...container.querySelectorAll<HTMLElement>('.ah-page')].map((page) => page.dataset.page);
    expect(pages).toEqual(['beranda', 'profil', 'program', 'pengembangan', 'prestasi', 'faq', 'fasilitas', 'guru', 'berita', 'agenda', 'galeri', 'dokumen', 'kontak', 'halaman-ppdb']);
    // One site to edit: no switcher, and no PPDB card for an account that cannot see registrations.
    expect(container.querySelector('[aria-label="Situs yang diedit"]')).toBeNull();
    expect(container.textContent).not.toContain('pendaftar PPDB');
    // The menu lists the same pages.
    const menu = [...container.querySelectorAll<HTMLElement>('.admin-side [data-page]')].map((link) => link.dataset.page);
    expect(menu).toEqual(pages);
  });

  it('saves the Beranda part by part and shows it on the site', async () => {
    const editor = await sdEditor();
    // The old settings address opens the Beranda.
    await openTab(editor.cookie, '/admin/sd/pengaturan');
    expect(router.currentRoute.value.name).toBe('portal-sd-beranda');

    const parts = [...container.querySelectorAll<HTMLElement>('form.pe-parts [data-part]')].map((part) => part.dataset.part);
    expect(parts[0]).toBe('hero');
    expect(parts).toContain('news');

    type(field('Judul besar'), 'Wujudkan generasi bertaqwa dan berprestasi.');
    // The hero shows the school's own fallback until it writes a heading.
    expect(field('Judul besar').placeholder).toBe("Belajar dengan Al-Qur'an, *tumbuh dengan akhlak.*");
    // A bare address gets its https:// as the editor saves.
    type(field('Tautan video YouTube'), 'youtu.be/abcdefghijk');
    const news = container.querySelector('[data-part="news"]')!;
    expect(news.querySelector<HTMLInputElement>('input')!.placeholder).toBe('Kabar SD');
    type(news.querySelectorAll<HTMLInputElement>('input')[1]!, 'Kabar dari kelas.');
    // A part filled from a list says where that list is edited.
    expect(news.querySelector('.ep-elsewhere')?.getAttribute('href')).toBe('/admin/sd/berita');
    container.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Tampilkan bagian Tanya jawab"]')!.click();
    await settle();
    expect(container.querySelector('[data-part="faq"]')?.textContent).toContain('Disembunyikan dari situs.');
    expect(container.querySelector('.pe-bar')?.textContent).toContain('Ada perubahan yang belum disimpan');

    container.querySelector<HTMLFormElement>('form.pe-parts')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    expect(container.querySelector('.pe-bar')?.textContent).not.toContain('Ada perubahan yang belum disimpan');
    const site = (await (await serverApp.request('/api/site/sd')).json()) as { data: { settings: PortalSettings } };
    expect(site.data.settings.heroTitle).toBe('Wujudkan generasi bertaqwa dan berprestasi.');
    expect(site.data.settings.video.url).toBe('https://youtu.be/abcdefghijk');
    expect(site.data.settings.home).toEqual({ hidden: ['faq'], text: { 'news.title': 'Kabar dari kelas.' } });
  });

  it('saves the contact details, the PPDB page and a list page heading from their own pages', async () => {
    const editor = await sdEditor();
    await openTab(editor.cookie, '/admin/sd/kontak');
    expect(router.currentRoute.value.name).toBe('portal-sd-kontak');
    type(field('Instagram'), 'instagram.com/sditinsanmulia');
    container.querySelector<HTMLFormElement>('form.pe-parts')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    await router.push('/admin/sd/halaman-ppdb');
    await settle();
    expect(router.currentRoute.value.name).toBe('portal-sd-ppdb-page');
    // The PPDB announcement is always on the site: no switch takes a part off.
    expect(container.querySelector('form.pe-parts [role="switch"]')).toBeNull();
    type(container.querySelector<HTMLInputElement>('input[placeholder="Biaya per gelombang."]')!, 'Biaya tahun ini.');
    container.querySelector<HTMLFormElement>('form.pe-parts')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    await router.push('/admin/sd/berita');
    await settle();
    const heading = container.querySelector<HTMLFormElement>('form.ph')!;
    type(heading.querySelector<HTMLInputElement>('input')!, 'Kabar sekolah');
    await settle();
    expect(heading.textContent).toContain('Simpan judul');
    heading.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    const site = (await (await serverApp.request('/api/site/sd')).json()) as { data: { settings: PortalSettings } };
    expect(site.data.settings.contact.instagram).toBe('https://instagram.com/sditinsanmulia');
    expect(site.data.settings.pages).toEqual({ text: { 'ppdb.feesTitle': 'Biaya tahun ini.', 'berita.title': 'Kabar sekolah' } });
  });

  it('keeps an SD editor out of the PAUD portal', async () => {
    const editor = await sdEditor();
    await openTab(editor.cookie, '/admin/paud');
    expect(String(router.currentRoute.value.name)).not.toMatch(/^portal-paud/);
  });
});
