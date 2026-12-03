// Shared by the Vendor Margins and Vendor RRP pages.
export const dateStr = (d) => String(d).slice(0, 10);
export const num = (n) => String(+Number(n).toFixed(4));

export function describeMargin(row) {
  if (!row.active) return 'Vendor inactive (discontinued)';
  const unit = row.valueType === 'percent' ? '%' : ' RM/unit';
  if (row.marginType === 'fixed') return `Fixed ${num(row.rate)}${unit}`;
  return `Tiered: ${(row.tiers || []).map((t) => `≥ RM${num(t.from)} → ${num(t.rate)}${unit}`).join(', ')}`;
}

// The setting in force on `today` (YYYY-MM-DD): the latest row whose effectiveFrom is not in the future.
export function currentMargin(rows, today) {
  return [...rows]
    .filter((r) => dateStr(r.effectiveFrom) <= today)
    .sort((a, b) => dateStr(b.effectiveFrom).localeCompare(dateStr(a.effectiveFrom)))[0] || null;
}
