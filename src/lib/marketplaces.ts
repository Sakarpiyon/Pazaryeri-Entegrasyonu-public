import { MarketplaceCode } from "@prisma/client";

export type MarketplaceGroup = "MARKETPLACE" | "ECOMMERCE";

export type MarketplaceDefinition = {
  code: MarketplaceCode;
  name: string;
  group: MarketplaceGroup;
};

export const marketplaceDefinitions: MarketplaceDefinition[] = [
  { code: MarketplaceCode.HEPSIBURADA, name: "Hepsiburada", group: "MARKETPLACE" },
  { code: MarketplaceCode.N11, name: "N11", group: "MARKETPLACE" },
  { code: MarketplaceCode.TRENDYOL, name: "Trendyol", group: "MARKETPLACE" },
  { code: MarketplaceCode.IDEASOFT, name: "İdeasoft", group: "ECOMMERCE" },
  { code: MarketplaceCode.IKAS, name: "İkas", group: "ECOMMERCE" },
  { code: MarketplaceCode.TICIMAX, name: "Ticimax", group: "ECOMMERCE" },
  { code: MarketplaceCode.TSOFT, name: "T-Soft", group: "ECOMMERCE" }
];

export function sortMarketplaceDefinitions<T extends { name: string; group: MarketplaceGroup }>(items: T[]) {
  return [...items].sort((a, b) => {
    if (a.group !== b.group) return a.group === "MARKETPLACE" ? -1 : 1;
    return a.name.localeCompare(b.name, "tr-TR");
  });
}
