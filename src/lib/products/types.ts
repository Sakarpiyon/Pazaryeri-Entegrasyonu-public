import type { MarketplaceCode } from "@/lib/orders/types";

export type NormalizedCatalogProduct = {
  marketplace: MarketplaceCode;
  productCode: string;
  barcode?: string;
  name: string;
  salesUrl?: string;
  imageUrl?: string;
  listPrice?: number;
  vatRate?: number;
  rawPayload?: Record<string, unknown>;
};

export type CatalogParseResult = {
  marketplace: MarketplaceCode;
  products: NormalizedCatalogProduct[];
  warnings: string[];
};

export type CatalogAdapter = {
  code: MarketplaceCode;
  label: string;
  detect(workbook: import("@/lib/orders/types").RawWorkbook): boolean;
  parseProducts(workbook: import("@/lib/orders/types").RawWorkbook): CatalogParseResult;
  detectMany?(workbooks: import("@/lib/orders/types").RawWorkbook[]): boolean;
  parseProductsMany?(workbooks: import("@/lib/orders/types").RawWorkbook[]): CatalogParseResult;
};
