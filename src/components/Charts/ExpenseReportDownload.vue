<template>
  <details class="rounded border border-slate-400 p-3">
    <summary class="cursor-pointer font-semibold">{{ t('labels.expense_report.title') }}</summary>
    <form class="mt-3 flex flex-wrap items-end gap-3" :aria-busy="loading" @submit.prevent="download">
      <label class="flex flex-col gap-1">
        {{ t('labels.choose_period') }}
        <select v-model="frequency" class="form-select rounded" :disabled="loading">
          <option value="month">{{ t('labels.monthly') }}</option>
          <option value="year">{{ t('labels.yearly') }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        {{ t('labels.expense_report.year') }}
        <input v-model.number="year" type="number" min="1001" :max="currentYear" required
          class="form-input w-24 rounded" :disabled="loading">
      </label>
      <label v-if="frequency === 'month'" class="flex flex-col gap-1">
        {{ t('labels.expense_report.month') }}
        <select v-model="month" class="form-select rounded" :disabled="loading">
          <option v-for="name, index in monthNames" :key="index" :value="index + 1"
            :disabled="year === currentYear && index >= currentMonth">{{ name }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        {{ t('labels.expense_report.language') }}
        <select v-model="language" class="form-select rounded" data-test="report-language" :disabled="loading">
          <option v-for="name, code in reportLanguages" :key="code" :value="code">{{ name }}</option>
        </select>
      </label>
      <button type="submit" class="rounded bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60"
        :disabled="loading">
        {{ t(loading ? 'labels.loading' : 'labels.expense_report.download') }}
      </button>
    </form>
    <p v-if="failed" class="mt-2 text-sm text-red-600" role="alert">{{ t('labels.expense_report.error') }}</p>
  </details>
</template>

<script setup lang="ts">
import { Capacitor } from '@capacitor/core';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import StatsService from '@/services/stats.service';

const { t, locale } = useI18n();
const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = now.getMonth() + 1;
const frequency = ref('month');
const year = ref(currentYear);
const month = ref(currentMonth);
const loading = ref(false);
const failed = ref(false);

// Languages the PDF report is available in; it defaults to the language of the app.
const reportLanguages: Record<string, string> = {
  it: 'Italiano', en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français',
};
const appLanguage = () => {
  const code = String(locale.value).split('-')[0].toLowerCase();
  return code in reportLanguages ? code : 'en';
};
const language = ref(appLanguage());
watch(locale, () => { language.value = appLanguage(); });

const monthNames = computed(() => {
  const format = new Intl.DateTimeFormat(locale.value, { month: 'long' });
  return Array.from({ length: 12 }, (_, index) => format.format(new Date(2000, index, 15)));
});
watch(year, (value) => {
  if (value === currentYear && month.value > currentMonth) month.value = currentMonth;
});

async function download() {
  if (loading.value) return;
  failed.value = false;
  loading.value = true;
  const period = frequency.value === 'month'
    ? `${year.value}-${String(month.value).padStart(2, '0')}`
    : String(year.value);
  const filename = `budgetcontrol-report-${period}.pdf`;

  try {
    const pdf = await new StatsService().expenseReport(period, language.value);
    if (Capacitor.isNativePlatform()) {
      await sharePdf(pdf, filename);
    } else {
      const url = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    }
  } catch (error) {
    failed.value = !(error instanceof Error && error.message === 'Share canceled');
  } finally {
    loading.value = false;
  }
}

async function sharePdf(pdf: Blob, filename: string) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'), import('@capacitor/share'),
  ]);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(pdf);
  });
  const file = await Filesystem.writeFile({ path: filename, directory: Directory.Cache, data });
  await Share.share({ files: [file.uri] });
}
</script>
