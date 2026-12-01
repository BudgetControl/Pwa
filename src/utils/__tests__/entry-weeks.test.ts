import { describe, expect, it } from 'vitest';
import { entryWeeks, weekStartForDate, weekRangeLabel } from '../entry-weeks';

describe('entry weeks', () => {
  it('groups Monday through Sunday across month and year boundaries', () => {
    expect(weekStartForDate('2026-12-28T00:00:00')).toBe('2026-12-28');
    expect(weekStartForDate('2027-01-03T23:59:59')).toBe('2026-12-28');
    expect(weekStartForDate('2027-01-04T00:00:00')).toBe('2027-01-04');
  });

  it('uses the local date rather than the UTC day', () => {
    const localMonday = new Date(2026, 11, 7, 0, 30);
    expect(weekStartForDate(localMonday.toISOString())).toBe('2026-12-07');
  });

  it('requests each visible week once and ignores missing or invalid dates', () => {
    expect(entryWeeks([
      { date_time: '2026-12-02T12:00:00' }, { date_time: '2026-12-01T12:00:00' },
      { date_time: '2026-11-29T12:00:00' }, { date_time: 'invalid' }, { date_time: '' },
    ])).toEqual(['2026-11-30', '2026-11-23']);
    expect(weekStartForDate('invalid')).toBeNull();
  });

  it('includes both years when the week crosses New Year', () => {
    const label = weekRangeLabel('2026-12-28', 'it');
    expect(label).toContain('2026');
    expect(label).toContain('2027');
  });
});
