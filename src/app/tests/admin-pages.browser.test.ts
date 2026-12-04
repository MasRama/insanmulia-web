import { describe, expect, it } from 'vitest';
import { adminPages } from '../admin-pages';
import router from '../router';

describe('admin pages mirror the site', () => {
  it('lists a school portal in the order of its public menu, with its PPDB page last', () => {
    expect(adminPages('sd').map((page) => page.label)).toEqual([
      'Beranda',
      'Profil',
      'Program belajar',
      'Pengembangan diri',
      'Prestasi',
      'Tanya jawab',
      'Fasilitas',
      'Guru & staf',
      'Berita & artikel',
      'Agenda',
      'Galeri',
      'Download dokumen',
      'Kontak',
      'PPDB',
    ]);
  });

  it('gives the Yayasan only the pages its site has', () => {
    const keys = adminPages('yayasan').map((page) => page.key);
    expect(keys).toEqual(['beranda', 'profil', 'prestasi', 'fasilitas', 'guru', 'berita', 'agenda', 'galeri', 'dokumen', 'kontak']);
    // Testimonials are on no public page, so they are on no admin page.
    expect(adminPages('sd').some((page) => page.key === 'testimoni')).toBe(false);
  });

  it('opens each page on an admin route and points at its address on the site', () => {
    for (const portal of ['yayasan', 'sd', 'paud'] as const) {
      for (const page of adminPages(portal)) {
        const resolved = router.resolve(page.route);
        expect(resolved.matched.length, `${portal} ${page.key}`).toBeGreaterThan(0);
        expect(resolved.name, `${portal} ${page.key}`).not.toBe('not-found');
      }
    }
    expect(adminPages('paud').find((page) => page.key === 'halaman-ppdb')?.sitePath).toBe('/ppdb/paud');
    expect(adminPages('sd').find((page) => page.key === 'berita')?.sitePath).toBe('/sd/berita');
    expect(adminPages('yayasan')[0]?.sitePath).toBe('/');
  });
});
