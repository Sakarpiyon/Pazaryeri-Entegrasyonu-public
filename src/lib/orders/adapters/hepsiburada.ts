import type { MarketplaceAdapter } from "../types";

export const hepsiburadaAdapter: MarketplaceAdapter = {
  code: "HEPSIBURADA",
  label: "Hepsiburada",
  detect: () => false,
  mapColumns: () => ({}),
  validate: () => ["Hepsiburada adaptörü iskelet halinde. Gerçek dosya formatı eklendiğinde tamamlanacak."],
  parseOrders: () => ({
    marketplace: "HEPSIBURADA",
    orders: [],
    warnings: ["Hepsiburada adaptörü henüz gerçek dosya parse etmiyor."]
  })
};
