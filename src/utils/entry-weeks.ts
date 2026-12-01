export function weekStartForDate(value: string | Date): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function entryWeeks(entries: Array<{ date_time: string }>): string[] {
  return [...new Set(entries.map(entry => weekStartForDate(entry.date_time)).filter((week): week is string => week !== null))];
}

export function weekRangeLabel(start: string, locale: string): string {
  const first = new Date(`${start}T12:00:00`);
  const last = new Date(first);
  last.setDate(last.getDate() + 6);
  const formatter = new Intl.DateTimeFormat(locale, {
    day: '2-digit', month: 'short',
    ...(first.getFullYear() !== last.getFullYear() ? { year: 'numeric' as const } : {})
  });
  return `${formatter.format(first)} – ${formatter.format(last)}`;
}
