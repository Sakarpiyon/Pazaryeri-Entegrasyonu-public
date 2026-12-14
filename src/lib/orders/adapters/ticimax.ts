import type {
  ColumnMap,
  MarketplaceAdapter,
  NormalizedOrder,
  NormalizedOrderItem,
  RawSheet,
  RawWorkbook
} from "../types";
import { asNumber, asText, buildRowPayload, parseTurkishDate } from "../parsing";

const requiredHeaders = [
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
];

const productHeaders = [
  "Ürün Kart ID",
  "Ürün Adı",
  "Stok Kodu",
  "Marka",
  "Barkod",
  "Adet",
  "Tutar",
  "Ürün KDV",
  "Ürün KDV Oranı",
  "Adetli Tutar"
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

function joinAddress(parts: string[]) {
  return parts.map((part) => part.trim()).filter(Boolean).join(" ");
}

function nonZero(...values: number[]) {
  return values.find((value) => value > 0) ?? 0;
}

function hasProductColumns(map: ColumnMap) {
  return productHeaders.every((header) => map[header] !== undefined);
}

function buildShippingAddress(row: unknown[], map: ColumnMap) {
  return joinAddress([
    asText(cell(row, map, "Teslimat Adresi")),
    asText(cell(row, map, "Teslimat Adres Tarifi")),
    asText(cell(row, map, "Teslimat İlçe")),
    asText(cell(row, map, "Teslimat Şehir")),
    asText(cell(row, map, "Teslimat Ülke"))
  ]);
}

function buildInvoiceAddress(row: unknown[], map: ColumnMap) {
  return joinAddress([
    asText(cell(row, map, "Fatura Adres")),
    asText(cell(row, map, "Fatura İlçe")),
    asText(cell(row, map, "Fatura Şehir"))
  ]);
}

function buildOrderTotals(row: unknown[], map: ColumnMap) {
  const subtotal = asNumber(cell(row, map, "Sipariş Tutarı"));
  const discountTotal = asNumber(cell(row, map, "Sipariş İndirim Tutarı"));
  const commissionTotal = asNumber(cell(row, map, "Komisyon Tutarı"));
  const vatTotal = asNumber(cell(row, map, "Toplam KDV"));
  const grandTotal = nonZero(
    asNumber(cell(row, map, "Toplam Ödeme Tutarı")),
    asNumber(cell(row, map, "Ödeme Tutar")),
    subtotal - discountTotal
  );

  return {
    subtotal,
    discountTotal,
    marketplaceDiscount: 0,
    commissionTotal,
    vatBase: Math.max(grandTotal - vatTotal, 0),
    vatTotal,
    grandTotal
  };
}

function buildProductItem(row: unknown[], map: ColumnMap, headers: string[]): NormalizedOrderItem {
  const quantity = asNumber(cell(row, map, "Adet")) || 1;
  const unitPrice = asNumber(cell(row, map, "Tutar"));
  const lineAmount = asNumber(cell(row, map, "Adetli Tutar"));

  return {
    barcode: asText(cell(row, map, "Barkod")) || undefined,
    productCode: asText(cell(row, map, "Stok Kodu")) || asText(cell(row, map, "Ürün Kart ID")) || undefined,
    productName: asText(cell(row, map, "Ürün Adı")),
    brand: asText(cell(row, map, "Marka")) || undefined,
    quantity,
    unitPrice,
    salesAmount: lineAmount || unitPrice * quantity,
    discountAmount: 0,
    marketplaceDiscount: 0,
    vatRate: asNumber(cell(row, map, "Ürün KDV Oranı")) || undefined,
    invoiceAmount: lineAmount || unitPrice * quantity,
    rawPayload: buildRowPayload(headers, row)
  };
}

function buildFallbackItem(row: unknown[], map: ColumnMap, headers: string[], totals: ReturnType<typeof buildOrderTotals>): NormalizedOrderItem {
  return {
    productCode: "TICIMAX-SIPARIS",
    productName: "Ticimax export dosyasında ürün kalemi bilgisi yok",
    quantity: 1,
    unitPrice: totals.grandTotal,
    salesAmount: totals.subtotal,
    discountAmount: totals.discountTotal,
    marketplaceDiscount: 0,
    vatRate: undefined,
    invoiceAmount: totals.grandTotal,
    rawPayload: buildRowPayload(headers, row)
  };
}

export const ticimaxAdapter: MarketplaceAdapter = {
  code: "TICIMAX",
  label: "Ticimax",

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
    if (!sheet) return ["Ticimax başlık yapısı bulunamadı."];
    const map = this.mapColumns(sheet);
    return requiredHeaders.filter((header) => map[header] === undefined).map((header) => `${header} kolonu eksik.`);
  },

  parseOrders(workbook) {
    const sheet = getOrderSheet(workbook);
    if (!sheet) {
      return { marketplace: "TICIMAX", orders: [], warnings: ["Ticimax sayfası bulunamadı."] };
    }

    const headerIndex = getHeaderRowIndex(sheet);
    const headers = sheet.rows[headerIndex].map(asText);
    const map = this.mapColumns(sheet);
    const warnings = this.validate(workbook);
    const productColumnsAvailable = hasProductColumns(map);
    const groups = new Map<string, { rows: unknown[][]; first: unknown[] }>();

    for (const row of sheet.rows.slice(headerIndex + 1)) {
      const orderNumber = asText(cell(row, map, "Sipariş No"));
      if (!orderNumber) continue;
      const orderId = asText(cell(row, map, "Sipariş ID"));
      const key = `${orderNumber}:${orderId}`;
      const group = groups.get(key) ?? { rows: [], first: row };
      group.rows.push(row);
      groups.set(key, group);
    }

    const orders: NormalizedOrder[] = Array.from(groups.values()).map(({ rows, first }) => {
      const totals = buildOrderTotals(first, map);
      const items = productColumnsAvailable
        ? rows.map((row) => buildProductItem(row, map, headers))
        : [buildFallbackItem(first, map, headers, totals)];
      const invoiceTitle = asText(cell(first, map, "Firma Adı"));
      const invoiceCustomer = invoiceTitle || asText(cell(first, map, "Fatura İsim"));

      return {
        marketplace: "TICIMAX",
        orderNumber: asText(cell(first, map, "Sipariş No")),
        packageNumber: asText(cell(first, map, "Sipariş ID")) || undefined,
        cargoCompany: asText(cell(first, map, "Kargo Firma")) || undefined,
        cargoCode: asText(cell(first, map, "Kargo Takip Numarası")) || asText(cell(first, map, "Sipariş Kargo Kodu")) || undefined,
        status: asText(cell(first, map, "Sipariş Durumu")) || undefined,
        orderDate: parseTurkishDate(cell(first, map, "Sipariş Tarihi")),
        deliveredAt: parseTurkishDate(cell(first, map, "Teslimat Günü")),
        customerName: asText(cell(first, map, "Teslimat Alıcı Adı")) || asText(cell(first, map, "Üye Adı")),
        customerEmail: asText(cell(first, map, "Üye Mail")) || undefined,
        customerPhone: asText(cell(first, map, "Teslimat Telefon")) || asText(cell(first, map, "Telefon")) || undefined,
        shippingAddress: buildShippingAddress(first, map) || undefined,
        invoiceAddress: buildInvoiceAddress(first, map) || undefined,
        invoiceCustomer: invoiceCustomer || undefined,
        invoiceTitle: invoiceTitle || undefined,
        invoiceTaxNumber: asText(cell(first, map, "Vergi/TC Kimlik No")) || undefined,
        invoiceTaxOffice: asText(cell(first, map, "Vergi Dairesi")) || undefined,
        country: asText(cell(first, map, "Teslimat Ülke")) || undefined,
        customerNote: asText(cell(first, map, "Sipariş Notu")) || asText(cell(first, map, "Müşteri Notu")) || asText(cell(first, map, "Not")) || undefined,
        items,
        totals,
        rawPayload: buildRowPayload(headers, first)
      };
    });

    if (orders.length && !productColumnsAvailable) {
      warnings.push("Ticimax export dosyasında ürün kalemi kolonları bulunmadığı için siparişler toplam satırıyla aktarıldı.");
    }

    return { marketplace: "TICIMAX", orders, warnings };
  }
};
