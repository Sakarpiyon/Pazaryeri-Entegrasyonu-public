import { describe, expect, it } from "vitest";
import { testWorkbook } from "../test-utils/workbook";
import { getCorporateInvoiceLabel } from "./details";
import { parseOrderWorkbook } from "./parser";

const trendyolOrder = {
  Barkod: "DEMO-BARKOD-1",
  "Paket No": "DEMO-PAKET-1",
  "Sipariş Tarihi": "01.06.2026",
  "Sipariş Numarası": "DEMO-TR-001",
  Alıcı: "Örnek Alıcı",
  "Teslimat Adresi": "Örnek Teslimat Adresi",
  "Fatura Adresi": "Örnek Fatura Adresi",
  "Ürün Adı": "Örnek Ürün",
  "Stok Kodu": "DEMO-SKU-1",
  Adet: 1,
  "Birim Fiyatı": 1500,
  "Faturalanacak Tutar": 1500
};

const ticimaxOrder = {
  "Sipariş ID": 1,
  "Sipariş No": "DEMO-TIC-001",
  "Üye Adı": "Örnek Alıcı",
  "Üye Mail": "alici@example.test",
  Telefon: "",
  "Toplam KDV": 20,
  "Sipariş Tutarı": 120,
  "Sipariş İndirim Tutarı": 0,
  "Toplam Ödeme Tutarı": 120,
  "Sipariş Tarihi": "01.06.2026",
  "Sipariş Durumu": "Ödendi",
  "Kargo Firma": "Örnek Kargo",
  "Teslimat Alıcı Adı": "Örnek Alıcı",
  "Teslimat Adresi": "Örnek Teslimat Adresi",
  "Fatura İsim": "Örnek Alıcı",
  "Fatura Adres": "Örnek Fatura Adresi",
  "Firma Adı": "",
  "Vergi/TC Kimlik No": "DEMO-VERGI-1",
  "Vergi Dairesi": "",
  "Sipariş Kaynağı": "Web",
  "Ürün Kart ID": 1,
  "Ürün Adı": "Örnek Ürün",
  "Stok Kodu": "DEMO-SKU-1",
  Marka: "Örnek Marka",
  Barkod: "DEMO-BARKOD-1",
  Adet: 1,
  Tutar: 120,
  "Ürün KDV": 20,
  "Ürün KDV Oranı": 20,
  "Adetli Tutar": 120
};

describe("Trendyol sipariş parser", () => {
  it("Trendyol dosyasını algılar ve siparişleri parse eder", async () => {
    const result = await parseOrderWorkbook(testWorkbook([trendyolOrder]));

    expect(result.marketplace).toBe("TRENDYOL");
    expect(result.orders).toHaveLength(1);
    expect(result.orders[0].orderNumber).toBe("DEMO-TR-001");
    expect(result.orders[0].customerName).toBe("Örnek Alıcı");
  });

  it("aynı sipariş numarası ve paket numarası altındaki kalemleri tek siparişte gruplar", async () => {
    const secondItem = {
      ...trendyolOrder,
      "Stok Kodu": "DEMO-SKU-2",
      "Birim Fiyatı": 1000,
      "Faturalanacak Tutar": 1000
    };
    const result = await parseOrderWorkbook(testWorkbook([trendyolOrder, secondItem]));
    const order = result.orders[0];

    expect(result.orders).toHaveLength(1);
    expect(order.items).toHaveLength(2);
    expect(order.totals.grandTotal).toBe(2500);
    expect(order.invoiceCustomer).toBe("Örnek Alıcı");
    expect(order.invoiceAddress).toBe("Örnek Fatura Adresi");
    expect(getCorporateInvoiceLabel(order)).toBe("Hayır");
  });
});

describe("Ticimax sipariş parser", () => {
  it("Ticimax ürünlü dosyasını algılar ve ürün satırlarını sipariş altında gruplar", async () => {
    const secondItem = { ...ticimaxOrder, "Stok Kodu": "DEMO-SKU-2" };
    const corporateOrder = {
      ...ticimaxOrder,
      "Sipariş ID": 2,
      "Sipariş No": "DEMO-TIC-002",
      "Firma Adı": "Örnek Şirket",
      "Vergi/TC Kimlik No": "DEMO-VERGI-2",
      "Vergi Dairesi": "Örnek Vergi Dairesi"
    };

    const result = await parseOrderWorkbook(testWorkbook([ticimaxOrder, secondItem, corporateOrder]));

    expect(result.marketplace).toBe("TICIMAX");
    expect(result.orders).toHaveLength(2);

    const [individual, corporate] = result.orders;
    expect(individual).toMatchObject({
      orderNumber: "DEMO-TIC-001",
      customerName: "Örnek Alıcı",
      customerEmail: "alici@example.test",
      cargoCompany: "Örnek Kargo",
      invoiceCustomer: "Örnek Alıcı",
      invoiceTaxNumber: "DEMO-VERGI-1",
      totals: { grandTotal: 120 }
    });
    expect(individual.items).toHaveLength(2);
    expect(individual.items[0]).toMatchObject({
      productCode: "DEMO-SKU-1",
      productName: "Örnek Ürün",
      brand: "Örnek Marka",
      quantity: 1,
      vatRate: 20
    });
    expect(individual.items[1].productCode).toBe("DEMO-SKU-2");

    expect(corporate).toMatchObject({
      orderNumber: "DEMO-TIC-002",
      invoiceCustomer: "Örnek Şirket",
      invoiceTitle: "Örnek Şirket",
      invoiceTaxOffice: "Örnek Vergi Dairesi",
      invoiceTaxNumber: "DEMO-VERGI-2"
    });
  });
});
