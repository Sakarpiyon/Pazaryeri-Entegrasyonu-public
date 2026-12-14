import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/secure-settings";

describe("güvenli ayar şifreleme", () => {
  const secret = "12345678901234567890123456789012";

  it("değeri düz metin olarak saklamadan geri çözer", () => {
    const encrypted = encryptSecret("erp-sifresi", secret);

    expect(encrypted).not.toContain("erp-sifresi");
    expect(decryptSecret(encrypted, secret)).toBe("erp-sifresi");
  });

  it("yanlış anahtarla şifreli veriyi açmaz", () => {
    const encrypted = encryptSecret("erp-sifresi", secret);

    expect(() => decryptSecret(encrypted, "abcdefabcdefabcdefabcdefabcdef12")).toThrow();
  });
});
