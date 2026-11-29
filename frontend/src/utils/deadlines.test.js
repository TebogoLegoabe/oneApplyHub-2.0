import { byDeadline, daysUntil, deadlineState } from './deadlines';

const NOW = new Date(2026, 10, 28, 15, 30); // 28 Nov 2026, mid-afternoon

describe('deadlines', () => {
  test('an opportunity is open for the whole of its deadline day', () => {
    expect(daysUntil('2026-11-28', NOW)).toBe(0);
    expect(deadlineState({ deadline: '2026-11-28' }, NOW)).toBe('closing-soon');
    expect(daysUntil('2026-11-28T00:00:00', NOW)).toBe(0);
    expect(daysUntil('2026-11-27', NOW)).toBe(-1);
    expect(deadlineState({ deadline: '2026-11-27' }, NOW)).toBe('closed');
  });

  test('counts calendar days and treats a missing date as rolling', () => {
    expect(daysUntil('2026-11-29', NOW)).toBe(1);
    expect(daysUntil('2027-01-31', NOW)).toBe(64);
    expect(deadlineState({ deadline: '2027-01-31' }, NOW)).toBe('open');
    expect(daysUntil(null, NOW)).toBe(Infinity);
    expect(deadlineState({ deadline: null }, NOW)).toBe('rolling');
    expect(daysUntil('not a date', NOW)).toBe(Infinity);
  });

  test('sorts open opportunities first, then undated ones, then the most recently closed', () => {
    jest.useFakeTimers().setSystemTime(NOW);
    const items = [
      { id: 'closed-old', deadline: '2026-06-30' },
      { id: 'rolling', deadline: null },
      { id: 'open-late', deadline: '2027-03-31' },
      { id: 'closed-recent', deadline: '2026-10-31' },
      { id: 'open-soon', deadline: '2026-12-15' },
    ];
    expect([...items].sort(byDeadline).map((item) => item.id)).toEqual(['open-soon', 'open-late', 'rolling', 'closed-recent', 'closed-old']);
    jest.useRealTimers();
  });
});
