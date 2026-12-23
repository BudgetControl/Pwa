import { flushPromises, mount } from '@vue/test-utils';
import { createI18n } from 'vue-i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExpenseReportDownload from '../ExpenseReportDownload.vue';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/services/stats.service', () => ({ default: class { expenseReport = request; } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));

describe('expense PDF download', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 23));
    request.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function render(locale = 'it') {
    const i18n = createI18n({ legacy: false, locale });
    i18n.global.setMissingHandler((_, key) => key);
    return mount(ExpenseReportDownload, { global: { plugins: [i18n] } });
  }

  it('downloads the selected year or month as a PDF', async () => {
    const wrapper = render();
    const files: string[] = [];
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:report'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      files.push(this.download);
    });
    request.mockResolvedValue(new Blob(['%PDF-'], { type: 'application/pdf' }));

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await wrapper.get('select').setValue('year');
    await wrapper.get('input').setValue('2025');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(request.mock.calls).toEqual([['2026-12', 'it'], ['2025', 'it']]);
    expect(files).toEqual(['budgetcontrol-report-2026-12.pdf', 'budgetcontrol-report-2025.pdf']);
    wrapper.unmount();
  });

  it('downloads the report in the app language or in the chosen one', async () => {
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:report'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    request.mockResolvedValue(new Blob(['%PDF-'], { type: 'application/pdf' }));

    const wrapper = render('fr-FR');
    const language = wrapper.get('[data-test="report-language"]');
    expect((language.element as HTMLSelectElement).value).toBe('fr');
    expect(language.findAll('option').map((option) => option.element.value)).toEqual(['it', 'en', 'de', 'es', 'fr']);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await language.setValue('de');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    wrapper.unmount();

    // An app language without a report translation falls back to English.
    const unsupported = render('pt');
    await unsupported.get('form').trigger('submit');
    await flushPromises();
    unsupported.unmount();

    expect(request.mock.calls.map((call) => call[1])).toEqual(['fr', 'de', 'en']);
  });

  it('shows a retryable error when the request fails', async () => {
    const wrapper = render();
    request.mockRejectedValue(new Error('Unavailable'));
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('labels.expense_report.error');
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined();
    wrapper.unmount();
  });
});
