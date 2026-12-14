import type { MarketplaceAdapter, MarketplaceCode, RawWorkbook } from "../types";
import { detectMarketplace } from "./detection";

type AdapterLoader = () => Promise<MarketplaceAdapter>;

const adapterLoaders: Partial<Record<MarketplaceCode, AdapterLoader>> = {
  TRENDYOL: async () => (await import("./trendyol")).trendyolAdapter,
  TICIMAX: async () => (await import("./ticimax")).ticimaxAdapter,
  N11: async () => (await import("./n11")).n11Adapter,
  HEPSIBURADA: async () => (await import("./hepsiburada")).hepsiburadaAdapter,
  IKAS: async () => (await import("./ikas")).ikasAdapter,
  IDEASOFT: async () => (await import("./ideasoft")).ideasoftAdapter,
  TSOFT: async () => (await import("./tsoft")).tsoftAdapter
};

export async function resolveMarketplaceAdapter(workbook: RawWorkbook) {
  const detected = detectMarketplace(workbook);
  if (!detected) return undefined;

  const loadAdapter = adapterLoaders[detected.code];
  return loadAdapter ? loadAdapter() : undefined;
}
