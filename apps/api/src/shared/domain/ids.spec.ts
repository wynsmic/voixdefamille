import { newId, UUID_V7 } from './ids';

describe('newId', () => {
  it('produces RFC 9562 version 7 UUIDs', () => {
    expect(newId()).toMatch(UUID_V7);
  });

  it('sorts by creation time', () => {
    const earlier = newId(Date.UTC(2026, 10, 8, 10, 0, 0));
    const later = newId(Date.UTC(2026, 10, 8, 10, 0, 1));
    expect(earlier < later).toBe(true);
  });

  it('encodes the millisecond timestamp in the first 48 bits', () => {
    const ms = Date.UTC(2026, 10, 8, 12, 34, 56, 789);
    const hex = newId(ms).replace(/-/g, '').slice(0, 12);
    expect(parseInt(hex, 16)).toBe(ms);
  });

  it('does not collide', () => {
    const ids = new Set(Array.from({ length: 10_000 }, () => newId(0)));
    expect(ids.size).toBe(10_000);
  });
});
