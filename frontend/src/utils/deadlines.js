// Deadlines for bursaries, internships and graduate programmes are calendar dates: an
// opportunity stays open for the whole of its deadline day.

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Whole calendar days until the deadline: 0 on the day itself, negative once it has passed, Infinity without a date. */
export const daysUntil = (value, now = new Date()) => {
  if (!value) return Infinity;
  const text = String(value);
  // Read "2026-11-30" (or "2026-11-30T00:00:00") as that local date, not as UTC midnight.
  const deadline = /^\d{4}-\d{2}-\d{2}/.test(text) ? new Date(`${text.slice(0, 10)}T00:00:00`) : new Date(text);
  if (Number.isNaN(deadline.getTime())) return Infinity;
  return Math.round((startOfDay(deadline) - startOfDay(now)) / 864e5);
};

/** 'open' | 'closing-soon' (30 days or fewer) | 'rolling' (no date) | 'closed'. */
export const deadlineState = (item, now) => {
  const days = daysUntil(item?.deadline, now);
  if (!Number.isFinite(days)) return 'rolling';
  if (days < 0) return 'closed';
  return days <= 30 ? 'closing-soon' : 'open';
};

export const isOpen = (item, now) => deadlineState(item, now) !== 'closed';

/**
 * Open opportunities first (soonest deadline first), then ones without a date, then closed
 * ones (most recently closed first), so what a student can still apply for comes first.
 */
export const byDeadline = (a, b) => {
  const rank = (item) => ({ closed: 2, rolling: 1 }[deadlineState(item)] ?? 0);
  const difference = rank(a) - rank(b);
  if (difference) return difference;
  const timeOf = (item) => new Date(String(item.deadline || '').slice(0, 10) || 0).getTime();
  return rank(a) === 2 ? timeOf(b) - timeOf(a) : timeOf(a) - timeOf(b);
};

export const formatDeadline = (value) => {
  if (!value) return 'No fixed date';
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}/.test(text) ? new Date(`${text.slice(0, 10)}T00:00:00`) : new Date(text);
  if (Number.isNaN(date.getTime())) return 'No fixed date';
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
};
