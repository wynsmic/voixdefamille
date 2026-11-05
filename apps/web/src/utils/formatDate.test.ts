import { formatDate } from './formatDate';

describe('formatDate', () => {
  it('returns an empty string for missing or invalid input', () => {
    expect(formatDate(undefined)).toBe('');
    expect(formatDate(null)).toBe('');
    expect(formatDate('not a date')).toBe('');
  });

  it('formats ISO strings, timestamps and Date objects identically', () => {
    const iso = '2026-03-14T09:30:00.000Z';
    const expected = formatDate(new Date(iso), 'fr-FR');
    expect(expected).not.toBe('');
    expect(formatDate(iso, 'fr-FR')).toBe(expected);
    expect(formatDate(Date.parse(iso), 'fr-FR')).toBe(expected);
  });
});
