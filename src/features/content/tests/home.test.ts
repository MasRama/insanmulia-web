import { describe, expect, it } from 'vitest';
import { PORTALS } from '../contract';
import { homeSections, homeShown, homeText, youtubeId } from '../home';

describe('home page sections', () => {
  it.each(PORTALS)('lists the %s home with unique keys, each text under its section, every fallback within its limit', (portal) => {
    const sections = homeSections(portal);
    expect(new Set(sections.map((section) => section.key)).size).toBe(sections.length);
    expect(sections.find((section) => section.key === 'hero')?.hideable).toBe(false);
    const keys = sections.flatMap((section) => section.texts.map((text) => text.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const section of sections) {
      for (const text of section.texts) {
        expect(text.key.startsWith(`${section.key}.`), text.key).toBe(true);
        expect(text.fallback.length, text.key).toBeLessThanOrEqual(text.max);
      }
    }
  });

  it('reads what the school wrote, or the fallback, and which sections it took off', () => {
    const home = { hidden: ['faq'], text: { 'news.title': 'Kabar dari kelas.' } };
    expect(homeText('sd', home, 'news.title')).toBe('Kabar dari kelas.');
    expect(homeText('sd', home, 'news.kick')).toBe('Kabar SD');
    expect(homeText('paud', undefined, 'ppdb.kick')).toBe('PPDB PAUD Insan Mulia');
    expect(homeShown(home, 'faq')).toBe(false);
    expect(homeShown(home, 'news')).toBe(true);
  });

  it('finds the video in every kind of YouTube link and nothing in other links', () => {
    for (const url of ['https://youtu.be/abcdefghijk', 'https://www.youtube.com/watch?v=abcdefghijk', 'https://www.youtube.com/watch?t=3&v=abcdefghijk', 'https://youtube.com/shorts/abcdefghijk', 'https://www.youtube.com/live/abcdefghijk']) {
      expect(youtubeId(url), url).toBe('abcdefghijk');
    }
    expect(youtubeId('https://vimeo.com/123456')).toBeNull();
    expect(youtubeId('')).toBeNull();
  });
});
