export type ErpConnectionSettings = {
  sqlServerAddress: string;
  databaseName?: string;
  username: string;
  password: string;
};

export type ErpCompanyOption = {
  databaseName: string;
  companyName: string;
  displayName: string;
};

function parseServerAddress(address: string) {
  const trimmedAddress = address.trim();
  const [serverAndInstance, portText] = trimmedAddress.split(",");
  const [server, instanceName] = serverAndInstance.split("\\");
  const port = portText ? Number(portText.trim()) : undefined;

  return {
    server: server.trim(),
    instanceName: instanceName?.trim(),
    port: Number.isFinite(port) ? port : undefined
  };
}

function createSqlConfig(settings: ErpConnectionSettings, database?: string) {
  const { server, instanceName, port } = parseServerAddress(settings.sqlServerAddress);

  return {
    server,
    database,
    user: settings.username,
    password: settings.password,
    port,
    options: {
      instanceName,
      encrypt: false,
      trustServerCertificate: true
    },
    connectionTimeout: 5000,
    requestTimeout: 5000
  };
}

export function validateErpConnectionSettings(settings: Partial<ErpConnectionSettings>) {
  const missingFields = [
    settings.sqlServerAddress ? "" : "MS SQL sunucu adresi",
    settings.username ? "" : "kullanıcı adı",
    settings.password ? "" : "şifre"
  ].filter(Boolean);

  if (missingFields.length) {
    return `${missingFields.join(", ")} doldurulmadan bağlantı testi yapılamaz.`;
  }

  return undefined;
}

export function explainSqlConnectionError(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const message = error instanceof Error ? error.message : "";

  if (/cannot open database|database .* requested by the login/i.test(message)) {
    return "SQL Server'a ulaşıldı ancak seçilen veritabanı açılamadı. Veritabanı adını SSMS'teki Databases listesinden birebir kontrol edin veya alanı boş bırakıp yalnızca sunucu bağlantısını test edin.";
  }

  if (code === "ELOGIN" || /login failed/i.test(message)) {
    return "SQL Server kullanıcı adı veya şifreyi kabul etmedi. ERP kullanıcı bilgilerini kontrol edin.";
  }

  if (code === "ETIMEOUT" || /timeout/i.test(message)) {
    return "SQL Server bağlantısı zaman aşımına uğradı. Sunucu adresi, port, VPN ve güvenlik duvarı ayarlarını kontrol edin.";
  }

  if (code === "ESOCKET" || /failed to connect|network/i.test(message)) {
    return "SQL Server ağına ulaşılamadı. Sunucu adresi, instance adı ve port bilgisini kontrol edin.";
  }

  return "Bağlantı testi tamamlanamadı. MS SQL sunucu bilgilerini ve kullanıcının bağlantı yetkisini kontrol edin.";
}

export async function testErpSqlConnection(settings: ErpConnectionSettings) {
  const validationMessage = validateErpConnectionSettings(settings);

  if (validationMessage) {
    return { ok: false, message: validationMessage };
  }

  const sql = await import("mssql");
  const pool = new sql.ConnectionPool(createSqlConfig(settings, settings.databaseName || undefined));

  try {
    await pool.connect();
    await pool.request().query("SELECT 1 AS connectionTest");

    return {
      ok: true,
      message: settings.databaseName
        ? "MS SQL bağlantısı başarılı. Seçilen ERP veritabanına erişim doğrulandı."
        : "MS SQL bağlantısı başarılı. Sunucuya giriş doğrulandı; ERP veritabanı adı seçimi sonraki eşleştirme adımında yapılabilir."
    };
  } catch (error) {
    return { ok: false, message: explainSqlConnectionError(error) };
  } finally {
    await pool.close();
  }
}

export async function discoverLinkCompanyDatabases(settings: ErpConnectionSettings) {
  const validationMessage = validateErpConnectionSettings(settings);

  if (validationMessage) {
    return { ok: false, message: validationMessage, companies: [] as ErpCompanyOption[] };
  }

  const sql = await import("mssql");
  const pool = new sql.ConnectionPool(createSqlConfig(settings, "master"));

  try {
    await pool.connect();
    const databaseResult = await pool.request().query<{ name: string }>(`
      SELECT name
      FROM sys.databases
      WHERE name LIKE 'YNS[0-9]%'
        AND state_desc = 'ONLINE'
      ORDER BY name
    `);

    const companies: ErpCompanyOption[] = [];

    for (const row of databaseResult.recordset) {
      if (!/^YNS\d+$/i.test(row.name)) continue;

      const databaseName = row.name;
      let companyName = "";

      try {
        const companyResult = await pool.request().query<{ companyName: string }>(`
          IF OBJECT_ID(N'[${databaseName}].[${databaseName}].[GEN14CAR]', N'U') IS NOT NULL
          BEGIN
            SELECT TOP 1 CAST(FieldValue AS nvarchar(255)) AS companyName
            FROM [${databaseName}].[${databaseName}].[GEN14CAR]
            WHERE FieldName = N'SirketKisaAdi'
              AND NULLIF(LTRIM(RTRIM(CAST(FieldValue AS nvarchar(255)))), N'') IS NOT NULL
            ORDER BY GENId DESC
          END
        `);
        companyName = companyResult.recordset[0]?.companyName?.trim() ?? "";
      } catch {
        companyName = "";
      }

      companies.push({
        databaseName,
        companyName,
        displayName: companyName ? `${databaseName} - ${companyName}` : databaseName
      });
    }

    return {
      ok: true,
      message: companies.length ? `${companies.length} Link Yeni Nesil şirket veritabanı bulundu.` : "YNS ile başlayan şirket veritabanı bulunamadı.",
      companies
    };
  } catch (error) {
    return { ok: false, message: explainSqlConnectionError(error), companies: [] as ErpCompanyOption[] };
  } finally {
    await pool.close();
  }
}
