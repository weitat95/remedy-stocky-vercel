import { addDays, weekdayMon0, weekStart } from './storeDate.js';

// Frontend copy of backend/src/services/taskRecurrence.js (occursOn / dueDatesBetween), used ONLY for the
// "Next due" preview in the New task form. The backend stays the source of truth; keep the two in step
// (src/utils/taskRecurrence.test.js pins the behaviour).
const MAX_SCAN_DAYS = 800;
const diffDays = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000);
const isLastDay = (s) => addDays(s, 1).slice(8) === '01';

export function occursOn(rule, due) {
  if (due < rule.startDate) return false;
  if (rule.endType === 'date' && rule.endDate && due > rule.endDate) return false;
  if (rule.frequency === 'monthly') return rule.dayOfMonth === -1 ? isLastDay(due) : Number(due.slice(8)) === rule.dayOfMonth;
  if (!rule.daysOfWeek.includes(weekdayMon0(due))) return false;
  if (rule.frequency === 'biweekly') return (diffDays(weekStart(rule.startDate), weekStart(due)) / 7) % 2 === 0;
  return true;
}

// The first `n` due dates, honouring "ends on a date" and "after N times".
export function nextDueDates(rule, n = 5) {
  const out = [];
  let d = rule.startDate;
  for (let i = 0; i < MAX_SCAN_DAYS && out.length < n; i += 1, d = addDays(d, 1)) {
    if (rule.endType === 'count' && out.length >= rule.endCount) break;
    if (occursOn(rule, d)) out.push(d);
  }
  return out;
}
