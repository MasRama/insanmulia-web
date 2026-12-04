import { ClipboardList, House, Phone, UserRound } from '@lucide/vue';
import type { Component } from 'vue';
import { CONTENT_TYPES, portalTypes, type ContentType, type Portal } from '../features/content/web';
import { portalRoute, TYPE_ICON } from './content-admin';
import { sitePages, sitePath } from './site-map';

/**
 * The admin reads like the site: each portal's public pages, in the order of
 * its menu, each opening the screen that edits it. The words and photos of
 * Beranda, Profil, Kontak and a school's PPDB pages live in the portal's
 * settings; every other page lists one content type.
 */
export type EditorPage = 'beranda' | 'profil' | 'kontak' | 'halaman-ppdb';

export interface AdminPage {
  /** An editor's own key, or the content type a list page shows. */
  key: EditorPage | ContentType;
  label: string;
  icon: Component;
  /** The route name of its admin screen; a list page also needs `params.type`. */
  route: { name: string; params?: { type: string } };
  /** Where the page is on the public site. */
  sitePath: string;
  /** The content type a list page shows. */
  type?: ContentType;
}

const EDITOR_ICON: Record<EditorPage, Component> = { beranda: House, profil: UserRound, kontak: Phone, 'halaman-ppdb': ClipboardList };

export function adminPages(portal: Portal): AdminPage[] {
  const routes = portalRoute(portal);
  const types = new Set(portalTypes(portal));
  const editor = (key: EditorPage, label: string, path: string): AdminPage => ({ key, label, icon: EDITOR_ICON[key], route: { name: routes[key] }, sitePath: path });
  const pages = sitePages(portal).flatMap((page): AdminPage[] => {
    const path = sitePath(portal, page.path);
    if (page.key === 'home') return [editor('beranda', 'Beranda', path)];
    if (page.key === 'profil') return [editor('profil', 'Profil', path)];
    if (page.key === 'kontak') return [editor('kontak', 'Kontak', path)];
    const type = page.type as ContentType | undefined;
    if (!type || !types.has(type)) return [];
    return [{ key: type, label: page.label, icon: TYPE_ICON[type], route: { name: routes.entries, params: { type } }, sitePath: path, type }];
  });
  // A school's PPDB announcement and form sit on the Yayasan site, but their words are the school's.
  if (portal !== 'yayasan') pages.push(editor('halaman-ppdb', 'PPDB', sitePath('yayasan', `ppdb/${portal}`)));
  return pages;
}

/** The page a content type is listed on, for headings and the way back. */
export function adminPageOf(portal: Portal, key: string): AdminPage | undefined {
  return adminPages(portal).find((page) => page.key === key);
}

/** A list page's label, or the type's own when it has no public page. */
export function listLabel(portal: Portal, type: ContentType): string {
  return adminPageOf(portal, type)?.label ?? CONTENT_TYPES[type].label;
}
