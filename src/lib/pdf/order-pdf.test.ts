import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { NormalizedOrder } from "@/lib/orders/types";
import { createOrderPdf, formatPdfPageLabel } from "./order-pdf";

function buildOrder(itemCount: number): NormalizedOrder {
  return {
    marketplace: "TICIMAX",
    orderNumber: "TEST-001",
    orderDate: new Date("2026-06-12T10:00:00"),
    customerName: "Test Müşteri",
    shippingAddress: "Uzun teslimat adresi test mahallesi test sokak no 1 İstanbul",
    invoiceCustomer: "Test Müşteri",
    invoiceAddress: "Uzun fatura adresi test mahallesi test sokak no 1 İstanbul",
    invoiceTaxNumber: "12345678901",
    invoiceTaxOffice: "Test Vergi Dairesi",
    items: Array.from({ length: itemCount }, (_, index) => ({
      productCode: `KOD-${index + 1}`,
      productName: `Test ürün kalemi ${index + 1}`,
      quantity: 1,
      unitPrice: 100,
      salesAmount: 100,
      discountAmount: 0,
      marketplaceDiscount: 0,
      vatRate: 20,
      invoiceAmount: 100
    })),
    totals: {
      subtotal: itemCount * 100,
      discountTotal: 0,
      marketplaceDiscount: 0,
      commissionTotal: 0,
      vatBase: itemCount * 100,
      vatTotal: itemCount * 20,
      grandTotal: itemCount * 100
    }
  };
}

describe("sipariş PDF çıktısı", () => {
  it("sayfa numarasını mevcut ve toplam sayfa sayısıyla formatlar", () => {
    expect(formatPdfPageLabel(4, 7)).toBe("Sayfa 4/7");
  });

  it("A4 dikey sayfa ölçüsüyle ve uzun kalemlerde çok sayfalı üretilir", async () => {
    const pdfBytes = await createOrderPdf(buildOrder(28));
    const document = await PDFDocument.load(pdfBytes);
    const firstPage = document.getPage(0);
    const { width, height } = firstPage.getSize();

    expect(width).toBeCloseTo(595.28, 1);
    expect(height).toBeCloseTo(841.89, 1);
    expect(height).toBeGreaterThan(width);
    expect(document.getPageCount()).toBeGreaterThan(1);
  });
});
