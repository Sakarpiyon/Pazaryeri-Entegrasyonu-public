import { describe, expect, it } from "vitest";
import { recalculateOrderTotals } from "./calculations";
import type { NormalizedOrder } from "./types";

describe("sipariş toplam hesaplama", () => {
  it("KDV matrahını ve genel toplamı kalemlerden hesaplar", () => {
    const order: NormalizedOrder = {
      marketplace: "TRENDYOL",
      orderNumber: "1",
      customerName: "Test",
      items: [
        {
          productName: "Ürün",
          quantity: 1,
          unitPrice: 120,
          salesAmount: 120,
          discountAmount: 0,
          marketplaceDiscount: 0,
          vatRate: 20,
          invoiceAmount: 120
        }
      ],
      totals: {
        subtotal: 0,
        discountTotal: 0,
        marketplaceDiscount: 0,
        commissionTotal: 0,
        vatBase: 0,
        vatTotal: 0,
        grandTotal: 0
      }
    };

    const result = recalculateOrderTotals(order);

    expect(result.totals.grandTotal).toBe(120);
    expect(result.totals.vatBase).toBe(100);
    expect(result.totals.vatTotal).toBe(20);
  });
});
