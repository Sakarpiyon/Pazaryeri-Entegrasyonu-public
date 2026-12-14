import type { MarketplaceAdapter } from "../types";

export const ideasoftAdapter: MarketplaceAdapter = {
  code: "IDEASOFT",
  label: "İdeasoft",
  detect: () => false,
  mapColumns: () => ({}),
  validate: () => ["İdeasoft adaptörü iskelet halinde. Gerçek dosya formatı eklendiğinde tamamlanacak."],
  parseOrders: () => ({
    marketplace: "IDEASOFT",
    orders: [],
    warnings: ["İdeasoft adaptörü henüz gerçek dosya parse etmiyor."]
  })
};
