import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthSession } from '../features/auth/web';
import type { Portal, TypeSummary } from '../features/content/web';
import { ppdbAccess } from '../features/ppdb/web';
import { contentClient, ppdbClient } from './cms';

/**
 * The numbers the menu and the page list show: how many entries each list
 * page holds (and how many still lack a photo), and how many PPDB
 * registrations no one has checked yet. Read again as the operator moves
 * between screens, so a saved entry shows in the count.
 */
export function usePortalSummary(portal: () => Portal | null): Ref<Map<string, TypeSummary>> {
  const route = useRoute();
  const summary = ref(new Map<string, TypeSummary>());
  let ticket = 0;
  async function load(): Promise<void> {
    const site = portal();
    const mine = ++ticket;
    if (!site) {
      summary.value = new Map();
      return;
    }
    const result = await contentClient.summary(site);
    if (mine !== ticket || !result.ok) return;
    summary.value = new Map(result.data.types.map((row) => [row.type, row]));
  }
  watch([portal, () => route.path], () => void load(), { immediate: true });
  return summary;
}

export function useNewRegistrations(): Ref<number | null> {
  const route = useRoute();
  const session = useAuthSession();
  const allowed = computed(() => session.allows(ppdbAccess('ppdb').view));
  const count = ref<number | null>(null);
  async function load(): Promise<void> {
    if (!allowed.value) {
      count.value = null;
      return;
    }
    const result = await ppdbClient.list({ limit: 1 });
    if (!result.ok) return;
    count.value = Object.values(result.data.counts).reduce((sum, level) => sum + level.baru, 0);
  }
  watch([allowed, () => route.path], () => void load(), { immediate: true });
  return count;
}
