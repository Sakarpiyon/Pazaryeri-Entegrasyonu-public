import type { NormalizedOrder } from "./types";

export function recalculateOrderTotals(order: NormalizedOrder): NormalizedOrder {
  const subtotal = order.items.reduce((total, item) => total + item.salesAmount, 0);
  const discountTotal = order.items.reduce((total, item) => total + item.discountAmount, 0);
  const marketplaceDiscount = order.items.reduce((total, item) => total + item.marketplaceDiscount, 0);
  const grandTotal = order.items.reduce((total, item) => total + item.invoiceAmount, 0);
  const vatTotal = order.items.reduce((total, item) => {
    const vatRate = item.vatRate ?? 0;
    return total + item.invoiceAmount - item.invoiceAmount / (1 + vatRate / 100);
  }, 0);

  return {
    ...order,
    totals: {
      subtotal,
      discountTotal,
      marketplaceDiscount,
      commissionTotal: order.totals.commissionTotal,
      vatBase: grandTotal - vatTotal,
      vatTotal,
      grandTotal
    }
  };
}
