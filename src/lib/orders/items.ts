type QuantitySource = {
  quantity: number | string | { toString(): string };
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

export function getItemUnit(item: Pick<QuantitySource, "rawPayload">) {
  return payloadValue(item.rawPayload, ["Birim", "Ürün Birimi", "Miktar Birimi", "Stok Birimi"]) ?? "Adet";
}

export function formatItemQuantity(item: QuantitySource) {
  return `${item.quantity.toString()} ${getItemUnit(item)}`;
}
