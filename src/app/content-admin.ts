import {
  Award,
  BookOpen,
  CalendarDays,
  FileText,
  HelpCircle,
  Images,
  MessageSquareQuote,
  Newspaper,
  Sparkles,
  UserRound,
  Building,
} from '@lucide/vue';
import type { Component } from 'vue';
import { CONTENT_TYPES, PORTAL_INFO, type ContentEntry, type ContentType, type Portal } from '../features/content/web';
import { dateShort } from '../shared/ui';

/** What the admin's content screens share: the site switcher's names, icons, route names and the one-line facts under an entry. */
export const PORTAL_SHORT: Record<Portal, string> = { yayasan: 'Yayasan', sd: 'SDIT', paud: 'PAUD' };

export const TYPE_ICON: Record<ContentType, Component> = {
  berita: Newspaper,
  agenda: CalendarDays,
  galeri: Images,
  prestasi: Award,
  fasilitas: Building,
  guru: UserRound,
  dokumen: FileText,
  pengembangan: Sparkles,
  program: BookOpen,
  faq: HelpCircle,
  testimoni: MessageSquareQuote,
};

/** Route names under one portal's admin. */
export function portalRoute(portal: Portal) {
  const base = `portal-${portal}`;
  return {
    home: base,
    beranda: `${base}-beranda`,
    profil: `${base}-profil`,
    kontak: `${base}-kontak`,
    'halaman-ppdb': `${base}-ppdb-page`,
    settings: `${base}-settings`,
    entries: `${base}-entries`,
    create: `${base}-new`,
    entry: `${base}-entry`,
  };
}

/** The facts shown under an entry in a list: its date and the fields that identify it. */
export function entryFacts(entry: Pick<ContentEntry, 'type' | 'date' | 'fields'>): string {
  const def = CONTENT_TYPES[entry.type];
  const parts: string[] = [];
  if ('date' in def) parts.push(entry.date ? dateShort(entry.date) : entry.type === 'agenda' ? 'Tanggal segera' : 'Tanpa tanggal');
  for (const field of def.fields) {
    const value = entry.fields[field.key];
    if (value && field.key !== 'video') parts.push(value);
  }
  return parts.join(' · ');
}

export const portalName = (portal: Portal) => PORTAL_INFO[portal].name;
