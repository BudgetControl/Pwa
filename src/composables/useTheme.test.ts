import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import Settings from '../views/settings/Settings.vue';
import { THEME_STORAGE_KEY, useTheme } from './useTheme';

describe('PWA appearance', () => {
  let dark = false;
  let mediaChange: () => void;
  let cleanup: (() => void) | undefined;
  const theme = useTheme();

  beforeEach(() => {
    vi.stubGlobal('localStorage', window.localStorage);
    localStorage.clear();
    dark = false;
    document.head.innerHTML = '<meta name="theme-color" content="#10b981">';
    vi.mocked(window.matchMedia).mockImplementation(() => ({
      get matches() { return dark; },
      addEventListener: vi.fn((_, listener) => { mediaChange = listener; }),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList));
  });

  afterEach(() => {
    cleanup?.();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.documentElement.classList.remove('dark');
  });

  it('follows device changes by default and updates browser chrome', () => {
    dark = true;
    cleanup = theme.initializeTheme();
    expect(theme.preference.value).toBe('system');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.querySelector('meta')?.content).toBe('#0f172a');
    dark = false;
    mediaChange();
    expect(theme.isDark.value).toBe(false);
    expect(document.querySelector('meta')?.content).toBe('#10b981');
  });

  it('restores a saved override and ignores system changes until automatic is selected', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    dark = true;
    cleanup = theme.initializeTheme();
    expect(theme.isDark.value).toBe(false);
    mediaChange();
    expect(theme.isDark.value).toBe(false);
    theme.setTheme('system');
    expect(theme.isDark.value).toBe(true);
  });

  it('changes and persists the theme through settings', async () => {
    cleanup = theme.initializeTheme();
    const wrapper = mount(Settings, { global: { stubs: { RouterLink: true } } });
    await wrapper.get('select').setValue('dark');
    expect(theme.isDark.value).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    await wrapper.get('select').setValue('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    wrapper.unmount();
  });

  it('syncs changes and cleared preferences from other tabs', () => {
    cleanup = theme.initializeTheme();
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY }));
    expect(theme.isDark.value).toBe(true);
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(theme.preference.value).toBe('system');
    expect(theme.isDark.value).toBe(false);
  });

  it('uses the system for invalid preferences and works without storage access', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'invalid');
    dark = true;
    cleanup = theme.initializeTheme();
    expect(theme.isDark.value).toBe(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage disabled'); });
    expect(() => theme.setTheme('light')).not.toThrow();
    expect(theme.isDark.value).toBe(false);
  });
});
