import type { MarketplaceAdapter } from "../types";

export const ikasAdapter: MarketplaceAdapter = {
  code: "IKAS",
  label: "İkas",
  detect: () => false,
  mapColumns: () => ({}),
  validate: () => ["İkas adaptörü iskelet halinde. Gerçek dosya formatı eklendiğinde tamamlanacak."],
  parseOrders: () => ({
    marketplace: "IKAS",
    orders: [],
    warnings: ["İkas adaptörü henüz gerçek dosya parse etmiyor."]
  })
};
