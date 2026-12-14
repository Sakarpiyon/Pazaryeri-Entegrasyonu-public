import { describe, expect, it } from "vitest";
import { testWorkbook } from "../test-utils/workbook";
import { parseCatalogWorkbook, parseCatalogWorkbooks } from "./parser";

describe("Ürün katalog parser", () => {
  it("Trendyol ürün katalog dosyasını parse eder", async () => {
    const workbook = testWorkbook([{
      Barkod: "DEMO-BARKOD-1",
      "Tedarikçi Stok Kodu": "DEMO-TR-1",
      "Ürün Adı": "Örnek Ürün",
      "Trendyol'da Satılacak Fiyat (KDV Dahil)": 150,
      "KDV Oranı": 20,
      "Trendyol.com Linki": "https://magaza.example.test/urun-1"
    }]);

    const result = await parseCatalogWorkbook(workbook);

    expect(result.marketplace).toBe("TRENDYOL");
    expect(result.products).toHaveLength(1);
    expect(result.products[0].productCode).toBe("DEMO-TR-1");
    expect(result.products[0].salesUrl).toBe("https://magaza.example.test/urun-1");
  });

  it("Ticimax URL anahtar dosyasını parse eder", async () => {
    const workbook = testWorkbook(Array.from({ length: 1001 }, (_, index) => ({
      "Sorgu Url": "https://magaza.example.test/urun-" + index,
      "Sayfa Tip": 3,
      "Hedef ID": "DEMO-KART-" + index
    })));

    const result = await parseCatalogWorkbook(workbook);

    expect(result.marketplace).toBe("TICIMAX");
    expect(result.products).toHaveLength(1001);
    expect(result.products[0].productCode).toBe("DEMO-KART-0");
    expect(result.products[0].salesUrl).toBe("https://magaza.example.test/urun-0");
  });

  it("Ticimax ürün, URL ve görsel dosyalarını birleşik katalog olarak parse eder", async () => {
    const products = testWorkbook(Array.from({ length: 17001 }, (_, index) => ({
      URUNKARTIID: "DEMO-KART-" + index,
      URUNID: "DEMO-URUN-" + index,
      STOKKODU: "DEMO-SKU-" + index,
      URUNADI: "Örnek Ürün " + index,
      SATISFIYATI: 170.568,
      KDVORANI: 20
    })));
    const urls = testWorkbook([{
      "Sorgu Url": "https://magaza.example.test/urun-0",
      "Sayfa Tip": 3,
      "Hedef ID": "DEMO-KART-0"
    }]);
    const images = testWorkbook([{
      "RESİM ID": "DEMO-RESIM-0",
      "Resim Adı": "https://magaza.example.test/gorsel-0.png",
      "Urun Kartı ID": "DEMO-KART-0"
    }]);

    const result = await parseCatalogWorkbooks([products, urls, images]);

    expect(result.marketplace).toBe("TICIMAX");
    expect(result.products).toHaveLength(17001);
    expect(result.products[0]).toMatchObject({
      productCode: "DEMO-SKU-0",
      name: "Örnek Ürün 0",
      salesUrl: "https://magaza.example.test/urun-0",
      imageUrl: "https://magaza.example.test/gorsel-0.png",
      listPrice: 170.568,
      vatRate: 20
    });
  }, 60000);
});
