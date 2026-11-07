import { InvalidError } from '../../../shared/domain/errors';
import { assertValidSlot, planSessions } from './session-planner';

const paris = (weekday: number, time: string) => ({ weekday, time, timezone: 'Europe/Paris' });
const localParis = (d: Date) =>
  new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);

describe('planSessions', () => {
  it('plans weekly sessions on the requested weekday and local time', () => {
    // Friday 6 Nov 2026, 14:00 UTC → next Tuesday 10:00 Paris = 10 Nov 09:00 UTC (winter, UTC+1)
    const dates = planSessions(paris(2, '10:00'), new Date('2026-11-06T14:00:00Z'), 3);
    expect(dates.map((d) => d.toISOString())).toEqual([
      '2026-11-10T09:00:00.000Z',
      '2026-11-17T09:00:00.000Z',
      '2026-11-24T09:00:00.000Z',
    ]);
  });

  it('keeps 10:00 local time across the March daylight saving change', () => {
    const dates = planSessions(paris(2, '10:00'), new Date('2027-03-20T12:00:00Z'), 2);
    expect(dates.map(localParis)).toEqual(['mardi 23/03 10:00', 'mardi 30/03 10:00']);
    expect(dates[0].toISOString()).toBe('2027-03-23T09:00:00.000Z'); // UTC+1
    expect(dates[1].toISOString()).toBe('2027-03-30T08:00:00.000Z'); // UTC+2
  });

  it('skips to next week when today is the slot day but the time has passed', () => {
    const tuesdayAfternoon = new Date('2026-11-10T15:00:00Z');
    expect(planSessions(paris(2, '10:00'), tuesdayAfternoon, 1)[0].toISOString()).toBe(
      '2026-11-17T09:00:00.000Z',
    );
  });

  it('uses the same day when the slot is later today', () => {
    const tuesdayMorning = new Date('2026-11-10T07:00:00Z');
    expect(planSessions(paris(2, '10:00'), tuesdayMorning, 1)[0].toISOString()).toBe(
      '2026-11-10T09:00:00.000Z',
    );
  });

  it('crosses month and year boundaries', () => {
    const dates = planSessions(paris(4, '18:30'), new Date('2026-12-28T00:00:00Z'), 2);
    expect(dates.map((d) => d.toISOString())).toEqual([
      '2026-12-31T17:30:00.000Z',
      '2027-01-07T17:30:00.000Z',
    ]);
  });

  it('rejects a negative or fractional count', () => {
    const from = new Date('2026-11-06T14:00:00Z');
    expect(() => planSessions(paris(2, '10:00'), from, -1)).toThrow(InvalidError);
    expect(() => planSessions(paris(2, '10:00'), from, 1.5)).toThrow(InvalidError);
  });

  it.each([
    [{ weekday: 0, time: '10:00', timezone: 'Europe/Paris' }],
    [{ weekday: 8, time: '10:00', timezone: 'Europe/Paris' }],
    [{ weekday: 1, time: '25:00', timezone: 'Europe/Paris' }],
    [{ weekday: 1, time: '9h', timezone: 'Europe/Paris' }],
    [{ weekday: 1, time: '09:00', timezone: 'Mars/Olympus' }],
  ])('rejects invalid slots %j', (slot) => {
    expect(() => assertValidSlot(slot)).toThrow(InvalidError);
  });
});
