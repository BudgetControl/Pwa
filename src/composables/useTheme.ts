import { readonly, ref } from 'vue';

export type ThemePreference = 'light' | 'dark' | 'system';
export const THEME_STORAGE_KEY = 'budgetcontrol-theme';
const preference = ref<ThemePreference>('system');
const isDark = ref(false);

function isTheme(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function useTheme() {
  function setTheme(value: ThemePreference) {
    preference.value = value;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, value);
    } catch { /* The theme still works when storage is unavailable. */ }
    applyTheme();
  }

  function applyTheme() {
    isDark.value = preference.value === 'dark' ||
      (preference.value === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', isDark.value);
    document.documentElement.style.colorScheme = isDark.value ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark.value ? '#0f172a' : '#10b981');
  }

  // Called once at startup; returns cleanup for listeners (also useful in tests).
  function initializeTheme() {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    function readPreference() {
      let saved: string | null = null;
      try { saved = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* Use system default. */ }
      preference.value = isTheme(saved) ? saved : 'system';
      applyTheme();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY || event.key === null) readPreference();
    }
    readPreference();
    media.addEventListener('change', applyTheme);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', applyTheme);
      window.removeEventListener('storage', onStorage);
    };
  }

  return { preference: readonly(preference), isDark: readonly(isDark), setTheme, initializeTheme };
}
