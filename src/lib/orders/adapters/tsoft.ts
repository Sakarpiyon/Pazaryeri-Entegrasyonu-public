import type { MarketplaceAdapter } from "../types";

export const tsoftAdapter: MarketplaceAdapter = {
  code: "TSOFT",
  label: "T-Soft",
  detect: () => false,
  mapColumns: () => ({}),
  validate: () => ["T-Soft adaptörü iskelet halinde. Gerçek dosya formatı eklendiğinde tamamlanacak."],
  parseOrders: () => ({
    marketplace: "TSOFT",
    orders: [],
    warnings: ["T-Soft adaptörü henüz gerçek dosya parse etmiyor."]
  })
};
