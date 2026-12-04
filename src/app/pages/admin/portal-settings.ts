import { computed, onBeforeUnmount, onMounted, reactive, ref, toRaw, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { contentRefusalText, emptySettings, fieldError, type Portal, type PortalSettings, type PortalSettingsRecord } from '../../../features/content/web';
import { showToast } from '../../../shared/ui';
import { mergeStale } from '../../account';
import { contentClient } from '../../cms';

// Links typed as a bare address ("instagram.com/…", "youtu.be/…") get their https://; anything else is left for the server to check.
const SOCIAL = ['instagram', 'facebook', 'youtube', 'tiktok'] as const;
const withScheme = (value: string) => {
  const link = value.trim();
  return link === '' || /^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`;
};

/**
 * A portal's settings record as one page editor holds it: every editor
 * (Beranda, Profil, Kontak, PPDB, a list page's heading) shows its own part
 * of the record and saves the whole of it, with the revision it was based
 * on. An edit someone else saved meanwhile is merged, never overwritten, and
 * leaving with unsaved changes asks first.
 */
export function usePortalSettings(portal: () => Portal) {
  const record = ref<PortalSettingsRecord | null>(null);
  const draft = reactive<PortalSettings>(emptySettings());
  const opened = ref<PortalSettings>(emptySettings());
  const loading = ref(true);
  const loadError = ref<string | null>(null);
  const errors = ref<Record<string, string[]>>();
  const saving = ref(false);

  function fill(settings: PortalSettings): void {
    Object.assign(draft, structuredClone(settings));
    opened.value = structuredClone(settings);
  }

  async function load(): Promise<void> {
    loading.value = true;
    const result = await contentClient.settings(portal());
    loading.value = false;
    if (!result.ok) {
      loadError.value = contentRefusalText(result);
      return;
    }
    loadError.value = null;
    errors.value = undefined;
    record.value = result.data.record;
    fill(result.data.record.settings);
  }
  watch(portal, () => void load(), { immediate: true });

  const dirty = computed(() => JSON.stringify(draft) !== JSON.stringify(opened.value));
  const error = (key: string) => fieldError(errors.value, `settings.${key}`);

  async function save(): Promise<boolean> {
    if (!record.value) return false;
    saving.value = true;
    // The plain values under the form's proxy: the browser cannot clone a reactive object.
    const settings = structuredClone(toRaw(draft)) as PortalSettings;
    settings.misi = settings.misi.map((line) => line.trim()).filter(Boolean);
    settings.tujuan = settings.tujuan.map((line) => line.trim()).filter(Boolean);
    for (const key of SOCIAL) settings.contact[key] = withScheme(settings.contact[key]);
    settings.video.url = withScheme(settings.video.url);
    const result = await contentClient.saveSettings(portal(), settings, record.value.revision);
    saving.value = false;
    if (result.ok) {
      errors.value = undefined;
      record.value = result.data.record;
      fill(result.data.record.settings);
      showToast('Tersimpan dan sudah tampil di situs', 'good');
      return true;
    }
    if (result.code === 'VALIDATION_ERROR') {
      errors.value = result.errors;
      showToast(contentRefusalText(result), 'bad');
      return false;
    }
    if (result.code === 'STALE_REVISION' && result.current) {
      const current = result.current as PortalSettingsRecord;
      const merged = mergeStale(opened.value, settings, current.settings);
      record.value = current;
      opened.value = structuredClone(current.settings);
      Object.assign(draft, merged);
      showToast('Halaman ini baru diubah orang lain. Perubahan Anda dipertahankan; periksa lalu simpan lagi.', 'warn');
      return false;
    }
    showToast(contentRefusalText(result), 'bad');
    return false;
  }

  function discard(): void {
    fill(opened.value);
    errors.value = undefined;
  }

  const leaving = ref<((leave: boolean) => void) | null>(null);
  onBeforeRouteLeave(() => (dirty.value ? new Promise<boolean>((resolve) => (leaving.value = resolve)) : true));
  function answerLeave(leave: boolean): void {
    leaving.value?.(leave);
    leaving.value = null;
  }
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (dirty.value) event.preventDefault();
  };
  onMounted(() => window.addEventListener('beforeunload', beforeUnload));
  onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));

  return { record, draft, loading, loadError, errors, saving, dirty, error, load, save, discard, leaving, answerLeave };
}

export type PortalSettingsState = ReturnType<typeof usePortalSettings>;
