import { computed, ref, watch, type ComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthSession } from '../features/auth/web';
import { contentAccess, PORTALS, type Portal } from '../features/content/web';
import type { AccessRule } from '../shared/security/access';

/**
 * Which site the admin is editing. A portal's own screens say it in their
 * route; every other screen (PPDB, photos, accounts) keeps the site last
 * opened, so the menu does not jump while the operator steps away.
 */
const STORAGE_KEY = 'im-admin-portal';
const isPortal = (value: unknown): value is Portal => typeof value === 'string' && (PORTALS as readonly string[]).includes(value);

function stored(): Portal | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isPortal(value) ? value : null;
  } catch {
    return null;
  }
}
const remembered = ref<Portal | null>(typeof window === 'undefined' ? null : stored());

/** The sites this session may edit, in menu order. */
export function editablePortals(allows: (rule: AccessRule) => boolean): Portal[] {
  const access = contentAccess('content');
  return PORTALS.filter((portal) => allows(access[portal]));
}

/** The site in view: the route's, else the one last opened, else the first the session may edit. */
export function pickPortal(routePortal: unknown, last: Portal | null, editable: readonly Portal[]): Portal | null {
  if (isPortal(routePortal) && editable.includes(routePortal)) return routePortal;
  if (last && editable.includes(last)) return last;
  return editable[0] ?? null;
}

/** Show another site's menu without leaving a screen that belongs to no site. */
export function rememberPortal(portal: Portal): void {
  remembered.value = portal;
  try {
    window.localStorage.setItem(STORAGE_KEY, portal);
  } catch {
    // A blocked storage only means the next visit opens the first site.
  }
}

export function useAdminPortal(): { current: ComputedRef<Portal | null>; editable: ComputedRef<Portal[]> } {
  const route = useRoute();
  const session = useAuthSession();
  const editable = computed(() => editablePortals(session.allows));
  const current = computed(() => pickPortal(route.meta.admin?.portal, remembered.value, editable.value));
  watch(
    current,
    (portal) => {
      if (portal && portal !== remembered.value) rememberPortal(portal);
    },
    { immediate: true },
  );
  return { current, editable };
}
