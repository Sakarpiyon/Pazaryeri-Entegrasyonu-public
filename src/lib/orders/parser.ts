import { resolveMarketplaceAdapter } from "./adapters";
import { readWorkbookFromBuffer } from "./excel";

export async function parseOrderWorkbook(buffer: Buffer) {
  const workbook = readWorkbookFromBuffer(buffer);
  const adapter = await resolveMarketplaceAdapter(workbook);

  if (!adapter) {
    throw new Error("Dosyanın hangi pazaryerine ait olduğu anlaşılamadı.");
  }

  const validationErrors = adapter.validate(workbook);
  const result = adapter.parseOrders(workbook);

  return {
    ...result,
    adapterLabel: adapter.label,
    warnings: [...validationErrors, ...result.warnings].filter(Boolean)
  };
}
