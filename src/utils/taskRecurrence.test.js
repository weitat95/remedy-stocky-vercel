import test from 'node:test';
import assert from 'node:assert/strict';
import { nextDueDates } from './taskRecurrence.js';

const base = { startDate: '2026-11-25', endType: 'never', daysOfWeek: [], dayOfMonth: null };

test('daily on chosen weekdays (Mon=0)', () => {
  assert.deepEqual(nextDueDates({ ...base, frequency: 'daily', daysOfWeek: [0, 2] }, 3), ['2026-11-25', '2026-11-30', '2026-12-02']);
});
test('every 2 weeks counts from the start date week', () => {
  assert.deepEqual(nextDueDates({ ...base, startDate: '2026-11-23', frequency: 'biweekly', daysOfWeek: [0] }, 3), ['2026-11-23', '2026-12-07', '2026-12-21']);
});
test('monthly last day and day 28', () => {
  assert.deepEqual(nextDueDates({ ...base, frequency: 'monthly', dayOfMonth: -1 }, 3), ['2026-11-30', '2026-12-31', '2027-01-31']);
  assert.deepEqual(nextDueDates({ ...base, frequency: 'monthly', dayOfMonth: 28 }, 2), ['2026-11-28', '2026-12-28']);
});
test('end after N times and end on a date', () => {
  assert.equal(nextDueDates({ ...base, frequency: 'daily', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], endType: 'count', endCount: 2 }).length, 2);
  assert.deepEqual(nextDueDates({ ...base, frequency: 'daily', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], endType: 'date', endDate: '2026-11-26' }), ['2026-11-25', '2026-11-26']);
});
