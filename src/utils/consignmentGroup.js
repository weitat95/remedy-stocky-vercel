// Mirror of backend groupReportLines (services/consignmentExport.js) so the preview matches the
// PDF/Excel: per location, one item per SKU (variant), summed. Keep the two in step.
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// null when nothing is tracked (shown "—", distinct from 0).
export const sumInventory = (items) => (items.some((i) => i.inventoryQty != null)
  ? items.reduce((a, i) => a + (i.inventoryQty ?? 0), 0) : null);

export function groupReportLines(lines) {
  const groups = new Map();
  for (const l of lines) {
    if (!groups.has(l.locationName)) groups.set(l.locationName, new Map());
    const items = groups.get(l.locationName);
    const key = l.variantId || l.sku || `${l.productTitle}|${l.variantTitle}`;
    const it = items.get(key);
    if (!it) {
      items.set(key, {
        key, vendor: l.vendor, productTitle: l.productTitle, sku: l.sku, rrp: l.rrp,
        quantity: l.quantity, inventoryQty: l.inventoryQty ?? null, netSales: l.netSales, payable: l.payable,
      });
    } else {
      it.quantity += l.quantity;
      it.netSales += l.netSales;
      it.payable += l.payable;
      if (it.inventoryQty == null && l.inventoryQty != null) it.inventoryQty = l.inventoryQty;
    }
  }
  return [...groups].map(([name, map]) => {
    const items = [...map.values()]
      .map((i) => ({ ...i, netSales: round2(i.netSales), payable: round2(i.payable) }))
      .sort((a, b) => a.productTitle.localeCompare(b.productTitle) || String(a.sku || '').localeCompare(String(b.sku || '')));
    return {
      name,
      items,
      quantity: items.reduce((a, i) => a + i.quantity, 0),
      inventoryQty: sumInventory(items),
      netSales: round2(items.reduce((a, i) => a + i.netSales, 0)),
      payable: round2(items.reduce((a, i) => a + i.payable, 0)),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
