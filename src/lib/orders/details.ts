type DetailSource = {
  customerNote?: string | null;
  rawPayload?: unknown;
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

export function getCustomerNote(order: DetailSource) {
  return order.customerNote || payloadValue(order.rawPayload, ["Müşteri Notu", "Sipariş Notu", "Not", "Sipariş Ürün Notu"]);
}

export function getCorporateInvoiceLabel(order: DetailSource) {
  const value = payloadValue(order.rawPayload, [
    "Kurumsal Faturalı Sipariş",
    "Kurumsal Faturali Siparis",
    "Kurumsal Fatura",
    "Kurumsal"
  ]);
  const normalized = value?.toLocaleLowerCase("tr-TR");

  if (normalized === "evet" || normalized === "true" || normalized === "1") return "Evet";
  if (normalized === "hayır" || normalized === "hayir" || normalized === "false" || normalized === "0") return "Hayır";
  return value || "Hayır";
}
