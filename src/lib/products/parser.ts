import { readWorkbookFromBuffer } from "@/lib/orders/excel";
import type { CatalogAdapter } from "./types";

const adapters: Array<() => Promise<CatalogAdapter>> = [
  async () => (await import("./adapters/trendyol")).trendyolCatalogAdapter,
  async () => (await import("./adapters/ticimax")).ticimaxCatalogAdapter
];

export async function parseCatalogWorkbook(buffer: Buffer) {
  const workbook = readWorkbookFromBuffer(buffer);

  for (const loadAdapter of adapters) {
    const adapter = await loadAdapter();
    if (adapter.detect(workbook)) {
      return {
        adapterLabel: adapter.label,
        ...adapter.parseProducts(workbook)
      };
    }
  }

  throw new Error("Dosyanın hangi platform katalog formatına ait olduğu anlaşılamadı.");
}

export async function parseCatalogWorkbooks(buffers: Buffer[]) {
  const workbooks = buffers.map((buffer) => readWorkbookFromBuffer(buffer));

  for (const loadAdapter of adapters) {
    const adapter = await loadAdapter();
    if (adapter.detectMany?.(workbooks) && adapter.parseProductsMany) {
      return {
        adapterLabel: adapter.label,
        ...adapter.parseProductsMany(workbooks)
      };
    }
  }

  if (buffers.length === 1) {
    return parseCatalogWorkbook(buffers[0]);
  }

  throw new Error("Dosyaların hangi platform katalog formatına ait olduğu anlaşılamadı.");
}
