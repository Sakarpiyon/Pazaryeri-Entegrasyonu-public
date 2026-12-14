import { describe, expect, it } from "vitest";
import { formatItemQuantity, getItemUnit } from "./items";

describe("sipariş kalemi miktar gösterimi", () => {
  it("birim bilgisi yoksa Adet kullanır", () => {
    expect(formatItemQuantity({ quantity: 2 })).toBe("2 Adet");
  });

  it("rawPayload içindeki birim bilgisini kullanır", () => {
    const item = { quantity: 3, rawPayload: { "Ürün Birimi": "Metre" } };

    expect(getItemUnit(item)).toBe("Metre");
    expect(formatItemQuantity(item)).toBe("3 Metre");
  });
});
