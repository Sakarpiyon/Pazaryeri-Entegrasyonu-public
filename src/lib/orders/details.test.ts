import { describe, expect, it } from "vitest";
import { getCorporateInvoiceLabel, getCustomerNote } from "./details";

describe("sipariş detay yardımcıları", () => {
  it("müşteri notunu ham payload içinden okur", () => {
    expect(getCustomerNote({ rawPayload: { "Sipariş Notu": "Kapıya bırakılmasın" } })).toBe("Kapıya bırakılmasın");
  });

  it("kurumsal faturalı sipariş bilgisini Evet/Hayır olarak normalleştirir", () => {
    expect(getCorporateInvoiceLabel({ rawPayload: { "Kurumsal Faturalı Sipariş": "Evet" } })).toBe("Evet");
    expect(getCorporateInvoiceLabel({ rawPayload: { "Kurumsal Faturalı Sipariş": "Hayır" } })).toBe("Hayır");
    expect(getCorporateInvoiceLabel({ rawPayload: { "Kurumsal Faturalı Sipariş": "1" } })).toBe("Evet");
    expect(getCorporateInvoiceLabel({ rawPayload: {} })).toBe("Hayır");
  });
});
