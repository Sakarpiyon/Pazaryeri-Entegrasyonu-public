import type { MarketplaceCode, RawWorkbook } from "../types";
import { asText } from "../parsing";

export type MarketplaceDetector = {
  code: MarketplaceCode;
  label: string;
  requiredHeaders: string[];
};

export const marketplaceDetectors: MarketplaceDetector[] = [
  {
    code: "TRENDYOL",
    label: "Trendyol",
    requiredHeaders: [
      "Barkod",
      "Paket No",
      "Sipariş Tarihi",
      "Sipariş Numarası",
      "Alıcı",
      "Teslimat Adresi",
      "Ürün Adı",
      "Stok Kodu",
      "Adet",
      "Birim Fiyatı",
      "Faturalanacak Tutar"
    ]
  },
  {
    code: "TICIMAX",
    label: "Ticimax",
    requiredHeaders: [
      "Sipariş ID",
      "Sipariş No",
      "Üye Adı",
      "Üye Mail",
      "Telefon",
      "Toplam KDV",
      "Sipariş Tutarı",
      "Sipariş İndirim Tutarı",
      "Toplam Ödeme Tutarı",
      "Sipariş Tarihi",
      "Sipariş Durumu",
      "Kargo Firma",
      "Teslimat Alıcı Adı",
      "Teslimat Adresi",
      "Fatura İsim",
      "Fatura Adres",
      "Sipariş Kaynağı"
    ]
  }
];

function rowHasHeaders(row: unknown[], headers: string[]) {
  const values = row.map(asText);
  return headers.every((header) => values.includes(header));
}

export function detectMarketplace(workbook: RawWorkbook) {
  return marketplaceDetectors.find((detector) =>
    workbook.sheets.some((sheet) => sheet.rows.some((row) => rowHasHeaders(row, detector.requiredHeaders)))
  );
}
