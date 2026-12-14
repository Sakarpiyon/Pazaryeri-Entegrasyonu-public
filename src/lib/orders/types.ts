export type MarketplaceCode =
  | "TRENDYOL"
  | "N11"
  | "HEPSIBURADA"
  | "TICIMAX"
  | "IKAS"
  | "IDEASOFT"
  | "TSOFT"
  | "FIRMA_SITESI";

export type RawWorkbook = {
  sheets: RawSheet[];
};

export type RawSheet = {
  name: string;
  rows: unknown[][];
};

export type ColumnMap = Record<string, number>;

export type NormalizedOrderItem = {
  barcode?: string;
  productCode?: string;
  productName: string;
  brand?: string;
  quantity: number;
  unitPrice: number;
  salesAmount: number;
  discountAmount: number;
  marketplaceDiscount: number;
  commissionRate?: number;
  vatRate?: number;
  invoiceAmount: number;
  gtipCode?: string;
  imageUrl?: string;
  productUrl?: string;
  rawPayload?: Record<string, unknown>;
};

export type NormalizedOrderTotals = {
  subtotal: number;
  discountTotal: number;
  marketplaceDiscount: number;
  commissionTotal: number;
  vatBase: number;
  vatTotal: number;
  grandTotal: number;
};

export type NormalizedOrder = {
  marketplace: MarketplaceCode;
  orderNumber: string;
  packageNumber?: string;
  cargoCompany?: string;
  cargoCode?: string;
  status?: string;
  orderDate?: Date;
  dueDate?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  invoiceAddress?: string;
  invoiceCustomer?: string;
  invoiceTitle?: string;
  invoiceTaxNumber?: string;
  invoiceTaxOffice?: string;
  country?: string;
  customerNote?: string;
  sellerPrivateNote?: string;
  items: NormalizedOrderItem[];
  totals: NormalizedOrderTotals;
  rawPayload?: Record<string, unknown>;
};

export type ParseResult = {
  marketplace: MarketplaceCode;
  orders: NormalizedOrder[];
  warnings: string[];
};

export type MarketplaceAdapter = {
  code: MarketplaceCode;
  label: string;
  detect(workbook: RawWorkbook): boolean;
  mapColumns(sheet: RawSheet): ColumnMap;
  validate(workbook: RawWorkbook): string[];
  parseOrders(workbook: RawWorkbook): ParseResult;
};
