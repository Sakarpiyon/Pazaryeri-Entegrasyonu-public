import type { MarketplaceAdapter } from "../types";

export const n11Adapter: MarketplaceAdapter = {
  code: "N11",
  label: "N11",
  detect: () => false,
  mapColumns: () => ({}),
  validate: () => ["N11 adaptörü iskelet halinde. Gerçek dosya formatı eklendiğinde tamamlanacak."],
  parseOrders: () => ({
    marketplace: "N11",
    orders: [],
    warnings: ["N11 adaptörü henüz gerçek dosya parse etmiyor."]
  })
};
