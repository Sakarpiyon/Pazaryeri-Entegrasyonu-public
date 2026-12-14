import { describe, expect, it } from "vitest";
import { enrichOrdersWithCatalog } from "./catalog";
import type { NormalizedOrder } from "@/lib/orders/types";

describe("ürün katalog eşleştirme", () => {
  it("platform ve ürün kodu ile eşleştirir, fiyat farkı notu üretir", () => {
    const order: NormalizedOrder = {
      marketplace: "TRENDYOL",
      orderNumber: "100",
      customerName: "Test",
      items: [
        {
          productCode: "ABC",
          productName: "Sipariş Ürünü",
          quantity: 1,
          unitPrice: 90,
          salesAmount: 90,
          discountAmount: 0,
          marketplaceDiscount: 0,
          invoiceAmount: 90
        }
      ],
      totals: {
        subtotal: 90,
        discountTotal: 0,
        marketplaceDiscount: 0,
        commissionTotal: 0,
        vatBase: 90,
        vatTotal: 0,
        grandTotal: 90
      }
    };

    const result = enrichOrdersWithCatalog(
      [order],
      [
        {
          marketplace: "TRENDYOL",
          productCode: "ABC",
          name: "Katalog Ürünü",
          listPrice: 100,
          vatRate: 10,
          salesUrl: "https://example.com/abc"
        }
      ],
      20
    );

    expect(result.orders[0].items[0].vatRate).toBe(10);
    expect(result.orders[0].items[0].productUrl).toBe("https://example.com/abc");
    expect(result.warnings.some((warning) => warning.message.includes("fiyat farkı"))).toBe(true);
  });
});
