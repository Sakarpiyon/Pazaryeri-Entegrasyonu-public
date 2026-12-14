import type { NormalizedOrder } from "@/lib/orders/types";

export type CatalogProduct = {
  marketplace: string;
  productCode: string;
  barcode?: string;
  name: string;
  salesUrl?: string;
  imageUrl?: string;
  listPrice?: number;
  vatRate?: number;
};

export type ProductMatchWarning = {
  orderNumber: string;
  productCode?: string;
  severity: "info" | "warning";
  message: string;
};

export function enrichOrdersWithCatalog(
  orders: NormalizedOrder[],
  products: CatalogProduct[],
  defaultVatRate = 20
) {
  const byCode = new Map(products.map((product) => [`${product.marketplace}:${product.productCode}`.toUpperCase(), product]));
  const warnings: ProductMatchWarning[] = [];

  const enriched = orders.map((order) => ({
    ...order,
    items: order.items.map((item) => {
      const key = `${order.marketplace}:${item.productCode ?? ""}`.toUpperCase();
      const product = byCode.get(key);
      const vatRate = product?.vatRate ?? item.vatRate ?? defaultVatRate;

      if (!product && item.productCode) {
        warnings.push({
          orderNumber: order.orderNumber,
          productCode: item.productCode,
          severity: "info",
          message: `${item.productCode} kodlu ürün katalogda bulunamadı.`
        });
      }

      if (product?.listPrice && Math.abs(product.listPrice - item.unitPrice) > 0.01) {
        warnings.push({
          orderNumber: order.orderNumber,
          productCode: item.productCode,
          severity: "warning",
          message: `${item.productCode} fiyat farkı: katalog ${product.listPrice}, sipariş ${item.unitPrice}.`
        });
      }

      if (product?.name && product.name.trim().toLocaleLowerCase("tr-TR") !== item.productName.trim().toLocaleLowerCase("tr-TR")) {
        warnings.push({
          orderNumber: order.orderNumber,
          productCode: item.productCode,
          severity: "info",
          message: `${item.productCode} ürün açıklaması katalogla farklı.`
        });
      }

      return {
        ...item,
        vatRate,
        productUrl: product?.salesUrl ?? item.productUrl,
        imageUrl: product?.imageUrl ?? item.imageUrl
      };
    })
  }));

  return { orders: enriched, warnings };
}
