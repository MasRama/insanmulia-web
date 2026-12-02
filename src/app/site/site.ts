import { ref, shallowRef, watchEffect, type Ref } from 'vue';
import {
  createSiteClient,
  homeShown,
  homeText,
  pageText,
  youtubeId,
  type ContentType,
  type EntryImage,
  type Portal,
  type PortalSettings,
  type PublicEntry,
  type PublicEntryPage,
  type SiteListQuery,
  type SitePortalData,
} from '../../features/content/web';
import { SITE_PORTAL_NAMES, type SitePortal } from '../site-map';

/**
 * What every public page shares: the site client, cached portal settings,
 * list loading, and the small formatting rules of the school's pages.
 */
export const siteClient = createSiteClient();

export type Tone = 'yayasan' | 'sd' | 'paud';

/** A portal's colour: SD magenta, PAUD purple, the Yayasan plum. */
export const TONE: Record<Tone, { accent: string; deep: string; name: string }> = {
  yayasan: { accent: 'var(--im-plum)', deep: 'var(--im-plum-2)', name: 'Yayasan' },
  sd: { accent: 'var(--im-sd)', deep: 'var(--im-sd-deep)', name: 'SD' },
  paud: { accent: 'var(--im-paud)', deep: 'var(--im-paud-deep)', name: 'PAUD' },
};

export const LOGO: Record<Portal, string> = { yayasan: '/brand/logo-yayasan.webp', sd: '/brand/logo-sd.webp', paud: '/brand/logo-paud.webp' };

// Settings change rarely; a visitor moving between pages reads them once a minute at most.
const SETTINGS_TTL = 60_000;
const portalCache = new Map<Portal, { at: number; load: Promise<SitePortalData | null> }>();

export function loadPortal(portal: Portal): Promise<SitePortalData | null> {
  const cached = portalCache.get(portal);
  if (cached && Date.now() - cached.at < SETTINGS_TTL) return cached.load;
  const load = siteClient.portal(portal).then((result) => {
    if (result.ok) return result.data;
    portalCache.delete(portal);
    return null;
  });
  portalCache.set(portal, { at: Date.now(), load });
  return load;
}

/** Drops the cached settings, so the next page reads them fresh (tests, and after the admin saves). */
export function forgetPortals(): void {
  portalCache.clear();
}

/** A portal's settings for a page, refreshed when the page's portal changes. Null while loading or when the server is unreachable. */
export function usePortal(portal: () => Portal): Ref<SitePortalData | null> {
  const data = shallowRef<SitePortalData | null>(null);
  watchEffect(() => {
    const wanted = portal();
    void loadPortal(wanted).then((loaded) => {
      if (portal() === wanted) data.value = loaded;
    });
  });
  return data;
}

export interface ListState {
  page: Ref<PublicEntryPage | null>;
  failed: Ref<boolean>;
}

/** A published list, reloaded when its portal, type or query changes. */
export function useEntries(source: () => { portal: Portal; type: ContentType; query?: SiteListQuery } | null): ListState {
  const page = shallowRef<PublicEntryPage | null>(null);
  const failed = ref(false);
  let ticket = 0;
  watchEffect(() => {
    const wanted = source();
    const mine = (ticket += 1);
    if (!wanted) return;
    void siteClient.list(wanted.portal, wanted.type, wanted.query).then((result) => {
      if (mine !== ticket) return;
      failed.value = !result.ok;
      page.value = result.ok ? result.data : { items: [], total: 0, page: 1, limit: 0 };
    });
  });
  return { page, failed };
}

export { youtubeId };

/** A home page's words and sections as its portal set them: `text('news.title')`, `shown('news')`. */
export function useHome(portal: () => Portal, data: Ref<SitePortalData | null>) {
  return {
    text: (key: string) => homeText(portal(), data.value?.settings.home, key),
    shown: (section: string) => homeShown(data.value?.settings.home, section),
  };
}

/** A page's words as its portal wrote them, or their fallbacks: `text('kontak.title')`. */
export function usePageText(portal: () => Portal, data: Ref<SitePortalData | null>) {
  return (key: string) => pageText(portal(), data.value?.settings.pages, key);
}

export function portalImage(data: SitePortalData | null, id: string | null | undefined): EntryImage | null {
  return data && id ? data.images[id] ?? null : null;
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** 2026-08-17 → 17 Agustus 2026. */
export function longDate(ymd: string | null): string {
  if (!ymd) return '';
  const [year, month, day] = ymd.split('-').map(Number);
  return `${day} ${MONTHS[month! - 1]} ${year}`;
}

/** The tile on an agenda row: day and short month, or "Segera" while the date is open. */
export function agendaTile(ymd: string | null): { top: string; bottom: string } {
  if (!ymd) return { top: 'TBA', bottom: 'Segera' };
  const [, month, day] = ymd.split('-').map(Number);
  return { top: String(day), bottom: MONTHS[month! - 1]!.slice(0, 3) };
}

/** The YouTube thumbnail of a gallery video, for an item without a photo of its own. */
export function videoThumb(entry: Pick<PublicEntry, 'image' | 'fields'>): string | null {
  const id = entry.image ? null : youtubeId(entry.fields.video);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** A phone number as people write it: 6281234567890 shows as 0812-3456-7890. */
export function phoneText(number: string): string {
  const digits = number.replace(/\D/g, '');
  const local = digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
  return /^08\d{8,11}$/.test(local) ? local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3') : number;
}

/** A WhatsApp chat link from a number written with its country code. */
export function whatsappLink(number: string, text?: string): string | null {
  const digits = number.replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function mapEmbed(query: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

export function mapLink(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** The school a news item came from, for its label on the Yayasan's lists. */
export function levelLabel(entry: Pick<PublicEntry, 'portal'>): string {
  return TONE[entry.portal].name;
}

/** The browser tab title as the page changes; the server wrote the first one. */
export function useTitle(title: () => string | null): void {
  watchEffect(() => {
    const value = title();
    if (value && typeof document !== 'undefined') document.title = value;
  });
}

export function pageTitle(portal: SitePortal, label: string | null, settings?: PortalSettings | null): string {
  const names = SITE_PORTAL_NAMES[portal];
  if (label) return `${label} | ${names.name}`;
  if (portal === 'yayasan') return 'Insan Mulia | Yayasan Pendidikan Islam Terpadu Insan Mulia';
  return `${names.name}${settings?.tagline ? ` | ${settings.tagline}` : ''}`;
}

/** A headline with *starred* words set in the accent colour, as the school types it in the admin. */
export function emphasize(text: string): { text: string; em: boolean }[] {
  return text
    .split(/(\*[^*]+\*)/)
    .filter(Boolean)
    .map((part) => (part.length > 2 && part.startsWith('*') && part.endsWith('*') ? { text: part.slice(1, -1), em: true } : { text: part.replaceAll('*', ''), em: false }));
}

/** Plain text from the school's sanitized HTML, cut at a word. */
export function textOf(html: string, max = Infinity): string {
  const text = (typeof DOMParser === 'undefined' ? html.replace(/<[^>]*>/g, ' ') : new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).trimEnd()}…`;
}
