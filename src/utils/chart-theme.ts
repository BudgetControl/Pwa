import { watch } from 'vue';
import { Chart } from 'chart.js';
import { useTheme } from '../composables/useTheme';

export function chartTextColor() {
  return useTheme().isDark.value ? '#e2e8f0' : '#334155';
}

export function chartGridColor() {
  return useTheme().isDark.value ? 'rgba(148, 163, 184, 0.2)' : 'rgba(51, 65, 85, 0.12)';
}

export function initializeChartTheme() {
  return watch(useTheme().isDark, () => {
    Chart.defaults.color = chartTextColor();
    Chart.defaults.borderColor = chartGridColor();
    Object.values(Chart.instances).forEach(chart => {
      chart.options.color = chartTextColor();
      chart.update('none');
    });
  }, { immediate: true });
}
