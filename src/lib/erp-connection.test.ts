import { describe, expect, it } from "vitest";
import { explainSqlConnectionError, validateErpConnectionSettings } from "@/lib/erp-connection";

describe("ERP MS SQL bağlantı testi", () => {
  it("sunucu, kullanıcı adı ve şifre eksikse kullanıcıya bildirir", () => {
    const message = validateErpConnectionSettings({});

    expect(message).toContain("MS SQL sunucu adresi");
    expect(message).toContain("kullanıcı adı");
    expect(message).toContain("şifre");
  });

  it("veritabanı adı olmadan bağlantı testine izin verir", () => {
    expect(
      validateErpConnectionSettings({
        sqlServerAddress: "SERVER\\SRVEXP",
        username: "sa",
        password: "secret"
      })
    ).toBeUndefined();
  });

  it("SQL giriş hatasını kullanıcı adı ve şifre kontrolüne yönlendirir", () => {
    const error = Object.assign(new Error("Login failed for user"), { code: "ELOGIN" });

    expect(explainSqlConnectionError(error)).toContain("kullanıcı adı veya şifre");
  });

  it("veritabanı açılamama hatasını veritabanı seçimine yönlendirir", () => {
    const error = Object.assign(new Error("Cannot open database 'TESTDB' requested by the login. The login failed."), { code: "ELOGIN" });

    expect(explainSqlConnectionError(error)).toContain("seçilen veritabanı açılamadı");
  });

  it("zaman aşımı hatasını ağ ve güvenlik duvarı kontrolüne yönlendirir", () => {
    const error = Object.assign(new Error("Connection timeout"), { code: "ETIMEOUT" });

    expect(explainSqlConnectionError(error)).toContain("zaman aşımına uğradı");
  });
});
