import type {
  ColumnMap,
  MarketplaceAdapter,
  NormalizedOrder,
  NormalizedOrderItem,
  RawSheet,
  RawWorkbook
} from "../types";
import { asNumber, asText, buildRowPayload, parseTurkishDate, sum } from "../parsing";

const requiredHeaders = [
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
];

function getOrderSheet(workbook: RawWorkbook): RawSheet | undefined {
  return workbook.sheets.find((sheet) =>
    sheet.rows.some((row) => requiredHeaders.every((header) => row.map(asText).includes(header)))
  );
}

function getHeaderRowIndex(sheet: RawSheet): number {
  return sheet.rows.findIndex((row) => requiredHeaders.every((header) => row.map(asText).includes(header)));
}

function cell(row: unknown[], map: ColumnMap, header: string) {
  const index = map[header];
  return index === undefined ? "" : row[index];
}

export const trendyolAdapter: MarketplaceAdapter = {
  code: "TRENDYOL",
  label: "Trendyol",

  detect(workbook) {
    return Boolean(getOrderSheet(workbook));
  },

  mapColumns(sheet) {
    const headerIndex = getHeaderRowIndex(sheet);
    if (headerIndex < 0) return {};

    return sheet.rows[headerIndex].reduce<ColumnMap>((map, header, index) => {
      const text = asText(header);
      if (text) map[text] = index;
      return map;
    }, {});
  },

  validate(workbook) {
    const sheet = getOrderSheet(workbook);
    if (!sheet) return ["Trendyol başlık yapısı bulunamadı."];
    const map = this.mapColumns(sheet);
    return requiredHeaders.filter((header) => map[header] === undefined).map((header) => `${header} kolonu eksik.`);
  },

  parseOrders(workbook) {
    const sheet = getOrderSheet(workbook);
    if (!sheet) {
      return { marketplace: "TRENDYOL", orders: [], warnings: ["Trendyol sayfası bulunamadı."] };
    }

    const headerIndex = getHeaderRowIndex(sheet);
    const headers = sheet.rows[headerIndex].map(asText);
    const map = this.mapColumns(sheet);
    const warnings = this.validate(workbook);
    const groups = new Map<string, { rows: unknown[][]; first: unknown[] }>();

    for (const row of sheet.rows.slice(headerIndex + 1)) {
      const orderNumber = asText(cell(row, map, "Sipariş Numarası"));
      if (!orderNumber) continue;
      const packageNumber = asText(cell(row, map, "Paket No"));
      const key = `${orderNumber}:${packageNumber}`;
      const group = groups.get(key) ?? { rows: [], first: row };
      group.rows.push(row);
      groups.set(key, group);
    }

    const orders: NormalizedOrder[] = Array.from(groups.values()).map(({ rows, first }) => {
      const items: NormalizedOrderItem[] = rows.map((row) => ({
        barcode: asText(cell(row, map, "Barkod")) || undefined,
        productCode: asText(cell(row, map, "Stok Kodu")) || undefined,
        productName: asText(cell(row, map, "Ürün Adı")),
        brand: asText(cell(row, map, "Marka")) || undefined,
        quantity: asNumber(cell(row, map, "Adet")),
        unitPrice: asNumber(cell(row, map, "Birim Fiyatı")),
        salesAmount: asNumber(cell(row, map, "Satış Tutarı")),
        discountAmount: asNumber(cell(row, map, "İndirim Tutarı")),
        marketplaceDiscount: asNumber(cell(row, map, "Trendyol İndirim Tutarı")),
        commissionRate: asNumber(cell(row, map, "Komisyon Oranı")) || undefined,
        invoiceAmount: asNumber(cell(row, map, "Faturalanacak Tutar")),
        gtipCode: asText(cell(row, map, "GTIP Kodu (HSCode)")) || undefined,
        rawPayload: buildRowPayload(headers, row)
      }));

      const subtotal = sum(items.map((item) => item.salesAmount));
      const discountTotal = sum(items.map((item) => item.discountAmount));
      const marketplaceDiscount = sum(items.map((item) => item.marketplaceDiscount));
      const grandTotal = sum(items.map((item) => item.invoiceAmount));
      const invoiceTitle = asText(cell(first, map, "Şirket İsmi"));
      const invoiceCustomer = invoiceTitle || asText(cell(first, map, "Alıcı - Fatura Adresi")) || asText(cell(first, map, "Alıcı"));

      return {
        marketplace: "TRENDYOL",
        orderNumber: asText(cell(first, map, "Sipariş Numarası")),
        packageNumber: asText(cell(first, map, "Paket No")) || undefined,
        cargoCompany: asText(cell(first, map, "Kargo Firması")) || undefined,
        cargoCode: asText(cell(first, map, "Kargo Kodu")) || undefined,
        status: asText(cell(first, map, "Sipariş Statüsü")) || undefined,
        orderDate: parseTurkishDate(cell(first, map, "Sipariş Tarihi")),
        dueDate: parseTurkishDate(cell(first, map, "Termin Süresinin Bittiği Tarih")),
        shippedAt: parseTurkishDate(cell(first, map, "Kargoya Teslim Tarihi")),
        deliveredAt: parseTurkishDate(cell(first, map, "Teslim Tarihi")),
        customerName: asText(cell(first, map, "Alıcı")),
        customerEmail: asText(cell(first, map, "E-Posta")) || undefined,
        customerPhone: asText(cell(first, map, "Müşteri Telefon No")) || undefined,
        shippingAddress: asText(cell(first, map, "Teslimat Adresi")) || undefined,
        invoiceAddress: asText(cell(first, map, "Fatura Adresi")) || undefined,
        invoiceCustomer: invoiceCustomer || undefined,
        invoiceTitle: invoiceTitle || undefined,
        invoiceTaxNumber: asText(cell(first, map, "Vergi Kimlik Numarası")) || undefined,
        invoiceTaxOffice: asText(cell(first, map, "Vergi Dairesi")) || undefined,
        country: asText(cell(first, map, "Ülke")) || undefined,
        items,
        totals: {
          subtotal,
          discountTotal,
          marketplaceDiscount,
          commissionTotal: 0,
          vatBase: grandTotal,
          vatTotal: 0,
          grandTotal
        },
        rawPayload: buildRowPayload(headers, first)
      };
    });

    return { marketplace: "TRENDYOL", orders, warnings };
  }
};
