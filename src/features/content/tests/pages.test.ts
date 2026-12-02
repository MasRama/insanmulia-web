import { describe, expect, it } from 'vitest';
import { PORTALS } from '../contract';
import { pageSections, pageText } from '../pages';

describe('other page texts', () => {
  it.each(PORTALS)('lists the %s pages with unique keys, each text under its page, every fallback within its limit', (portal) => {
    const sections = pageSections(portal);
    expect(new Set(sections.map((section) => section.key)).size).toBe(sections.length);
    const keys = sections.flatMap((section) => section.texts.map((text) => text.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const section of sections) {
      expect(section.hideable, section.key).toBe(false);
      for (const text of section.texts) {
        expect(text.key.startsWith(`${section.key}.`), text.key).toBe(true);
        expect(text.fallback.length, text.key).toBeLessThanOrEqual(text.max);
        // The contract caps every stored text at 600; no page may ask for more.
        expect(text.max, text.key).toBeLessThanOrEqual(600);
      }
    }
  });

  it('gives only the schools a PPDB announcement and a registration form', () => {
    const keys = (portal: (typeof PORTALS)[number]) => pageSections(portal).map((section) => section.key);
    expect(keys('sd')).toEqual(expect.arrayContaining(['ppdb', 'daftar', 'program', 'faq']));
    expect(keys('yayasan')).not.toEqual(expect.arrayContaining(['ppdb']));
    expect(keys('yayasan')).not.toContain('daftar');
    expect(keys('yayasan')).not.toContain('program');
  });

  it('reads what the school wrote, or the fallback', () => {
    const pages = { text: { 'kontak.title': 'Mampir ke sekolah.' } };
    expect(pageText('sd', pages, 'kontak.title')).toBe('Mampir ke sekolah.');
    expect(pageText('sd', pages, 'kontak.kick')).toBe('Kontak');
    expect(pageText('paud', undefined, 'ppdb.title')).toBe('Penerimaan peserta didik baru PAUD Insan Mulia.');
    expect(pageText('sd', undefined, 'galeri.intro')).toBe('Foto dan video kegiatan SDIT Insan Mulia Bululawang.');
    expect(pageText('yayasan', undefined, 'ppdb.title')).toBe('');
  });
});
