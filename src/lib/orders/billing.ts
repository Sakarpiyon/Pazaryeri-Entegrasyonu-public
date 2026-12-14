type BillingSource = {
  customerName?: string | null;
  invoiceAddress?: string | null;
  invoiceCustomer?: string | null;
  invoiceTitle?: string | null;
  invoiceTaxNumber?: string | null;
  invoiceTaxOffice?: string | null;
  rawPayload?: unknown;
};

export type BillingInfo = {
  invoiceName: string;
  invoiceAddress?: string;
  taxNumber?: string;
  taxOffice?: string;
};

function payloadValue(rawPayload: unknown, keys: string[]) {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) return undefined;
  const payload = rawPayload as Record<string, unknown>;

  for (const key of keys) {
    const value = payload[key];
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }

  return undefined;
}

export function getBillingInfo(order: BillingSource): BillingInfo {
  const invoiceTitle = order.invoiceTitle || payloadValue(order.rawPayload, ["Şirket İsmi", "Firma Adı"]);
  const invoiceCustomer = order.invoiceCustomer || payloadValue(order.rawPayload, ["Alıcı - Fatura Adresi", "Fatura İsim"]);

  return {
    invoiceName: invoiceTitle || invoiceCustomer || order.customerName || "-",
    invoiceAddress: order.invoiceAddress || payloadValue(order.rawPayload, ["Fatura Adresi", "Fatura Adres"]),
    taxNumber: order.invoiceTaxNumber || payloadValue(order.rawPayload, ["Vergi Kimlik Numarası", "Vergi/TC Kimlik No"]),
    taxOffice: order.invoiceTaxOffice || payloadValue(order.rawPayload, ["Vergi Dairesi"])
  };
}
