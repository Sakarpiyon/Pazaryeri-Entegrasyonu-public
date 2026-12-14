import { asNumber, asText, buildRowPayload } from "@/lib/orders/parsing";
import type { RawWorkbook } from "@/lib/orders/types";
import type { CatalogAdapter, NormalizedCatalogProduct } from "../types";

const requiredHeaders = ["Barkod", "Tedarikçi Stok Kodu", "Ürün Adı", "Trendyol'da Satılacak Fiyat (KDV Dahil)", "KDV Oranı", "Trendyol.com Linki"];

function getSheet(workbook: RawWorkbook) {
  return workbook.sheets.find((sheet) => sheet.rows.some((row) => requiredHeaders.every((header) => row.map(asText).includes(header))));
}

function headerIndex(sheet: NonNullable<ReturnType<typeof getSheet>>) {
  return sheet.rows.findIndex((row) => requiredHeaders.every((header) => row.map(asText).includes(header)));
}

function mapColumns(headers: string[]) {
  return headers.reduce<Record<string, number>>((map, header, index) => {
    if (header) map[header] = index;
    return map;
  }, {});
}

function cell(row: unknown[], map: Record<string, number>, header: string) {
  const index = map[header];
  return index === undefined ? "" : row[index];
}

export const trendyolCatalogAdapter: CatalogAdapter = {
  code: "TRENDYOL",
  label: "Trendyol",
  detect: (workbook) => Boolean(getSheet(workbook)),
  parseProducts(workbook) {
    const sheet = getSheet(workbook);
    if (!sheet) return { marketplace: "TRENDYOL", products: [], warnings: ["Trendyol katalog sayfası bulunamadı."] };
    const index = headerIndex(sheet);
    const headers = sheet.rows[index].map(asText);
    const map = mapColumns(headers);
    const products: NormalizedCatalogProduct[] = sheet.rows.slice(index + 1).map((row) => {
      const productCode = asText(cell(row, map, "Tedarikçi Stok Kodu")) || asText(cell(row, map, "Model Kodu")) || asText(cell(row, map, "Barkod"));
      return {
        marketplace: "TRENDYOL",
        productCode,
        barcode: asText(cell(row, map, "Barkod")) || undefined,
        name: asText(cell(row, map, "Ürün Adı")) || productCode,
        salesUrl: asText(cell(row, map, "Trendyol.com Linki")) || undefined,
        imageUrl: asText(cell(row, map, "Görsel 1")) || undefined,
        listPrice: asNumber(cell(row, map, "Trendyol'da Satılacak Fiyat (KDV Dahil)")) || asNumber(cell(row, map, "Piyasa Satış Fiyatı (KDV Dahil)")) || undefined,
        vatRate: asNumber(cell(row, map, "KDV Oranı")) || undefined,
        rawPayload: buildRowPayload(headers, row)
      } satisfies NormalizedCatalogProduct;
    }).filter((product) => product.productCode);

    return { marketplace: "TRENDYOL", products, warnings: [] };
  }
};
