"use server";

import { MarketplaceCode } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { createDatabaseBackup, listDatabaseBackups, restoreDatabaseBackup } from "@/lib/database-backup";
import { discoverLinkCompanyDatabases, testErpSqlConnection } from "@/lib/erp-connection";
import { marketplaceDefinitions } from "@/lib/marketplaces";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secure-settings";

export type DatabaseResetTarget = "orders" | "products";

const ERP_SETTINGS_ID = "default";

function formValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function validMarketplaceCodes(codes: string[]) {
  const allowed = new Set(marketplaceDefinitions.map((marketplace) => marketplace.code));
  return Array.from(new Set(codes.filter((code): code is MarketplaceCode => allowed.has(code as MarketplaceCode))));
}

function validTargets(targets: string[]) {
  const allowed = new Set<DatabaseResetTarget>(["orders", "products"]);
  return Array.from(new Set(targets.filter((target): target is DatabaseResetTarget => allowed.has(target as DatabaseResetTarget))));
}

function safeRevalidatePath(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // Next request context'i dışında çalışan doğrulama scriptlerinde revalidatePath kullanılamaz.
  }
}

export async function resetDatabaseSelection(params: { marketplaceCodes: string[]; targets: string[] }) {
  const marketplaceCodes = validMarketplaceCodes(params.marketplaceCodes);
  const targets = validTargets(params.targets);

  if (!marketplaceCodes.length) {
    return { ok: false, message: "Silme işlemi için en az bir platform seçilmelidir.", deleted: { orders: 0, products: 0, catalogs: 0, uploads: 0 } };
  }

  if (!targets.length) {
    return { ok: false, message: "Silme işlemi için ürünler veya siparişler seçilmelidir.", deleted: { orders: 0, products: 0, catalogs: 0, uploads: 0 } };
  }

  const marketplaces = await prisma.marketplace.findMany({
    where: { code: { in: marketplaceCodes } },
    select: { id: true, name: true }
  });
  const marketplaceIds = marketplaces.map((marketplace) => marketplace.id);

  if (!marketplaceIds.length) {
    return { ok: false, message: "Seçilen platformlar veritabanında bulunamadı.", deleted: { orders: 0, products: 0, catalogs: 0, uploads: 0 } };
  }

  let deletedOrders = 0;
  let deletedProducts = 0;
  let deletedCatalogs = 0;
  let deletedUploads = 0;

  if (targets.includes("orders")) {
    const result = await prisma.order.deleteMany({
      where: { marketplaceId: { in: marketplaceIds } }
    });
    deletedOrders = result.count;

    const uploads = await prisma.uploadedFile.deleteMany({
      where: {
        marketplaceId: { in: marketplaceIds },
        orders: { none: {} }
      }
    });
    deletedUploads = uploads.count;
  }

  if (targets.includes("products")) {
    const products = await prisma.product.deleteMany({
      where: { marketplaceId: { in: marketplaceIds } }
    });
    deletedProducts = products.count;

    const catalogs = await prisma.productCatalog.deleteMany({
      where: { marketplaceId: { in: marketplaceIds } }
    });
    deletedCatalogs = catalogs.count;
  }

  safeRevalidatePath("/");
  safeRevalidatePath("/katalog");
  safeRevalidatePath("/ayarlar");

  const platformNames = marketplaces.map((marketplace) => marketplace.name).join(", ");
  const pieces = [
    targets.includes("orders") ? `${deletedOrders} sipariş` : "",
    targets.includes("products") ? `${deletedProducts} ürün` : "",
    deletedCatalogs ? `${deletedCatalogs} katalog kaydı` : "",
    deletedUploads ? `${deletedUploads} dosya kaydı` : ""
  ].filter(Boolean);

  return {
    ok: true,
    message: `${platformNames} için ${pieces.join(", ")} silindi.`,
    deleted: {
      orders: deletedOrders,
      products: deletedProducts,
      catalogs: deletedCatalogs,
      uploads: deletedUploads
    }
  };
}

export async function createLocalDatabaseBackup() {
  try {
    const backup = await createDatabaseBackup();
    safeRevalidatePath("/ayarlar");

    return {
      ok: true,
      message: `${backup.name} yedeği data_backup klasörüne alındı.`,
      backup,
      backups: await listDatabaseBackups()
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Veritabanı yedeği alınamadı.",
      backups: await listDatabaseBackups()
    };
  }
}

export async function restoreLocalDatabaseBackup(fileName: string) {
  try {
    await prisma.$disconnect();
    const backup = await restoreDatabaseBackup(fileName);

    safeRevalidatePath("/");
    safeRevalidatePath("/katalog");
    safeRevalidatePath("/siparisler");
    safeRevalidatePath("/ayarlar");

    return {
      ok: true,
      message: `${backup.name} yedeği geri yüklendi. Mevcut veritabanı seçilen yedekle değiştirildi.`,
      backups: await listDatabaseBackups()
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Yedekten geri dönme işlemi tamamlanamadı.",
      backups: await listDatabaseBackups()
    };
  }
}

export async function saveErpSettings(formData: FormData) {
  const brand = formValue(formData, "brand");
  const version = formValue(formData, "version");
  const sqlServerAddress = formValue(formData, "sqlServerAddress");
  const databaseName = formValue(formData, "databaseName");
  const defaultCompanyDatabase = formValue(formData, "defaultCompanyDatabase");
  const defaultCompanyName = formValue(formData, "defaultCompanyName");
  const defaultPeriodCode = formValue(formData, "defaultPeriodCode");
  const username = formValue(formData, "username");
  const password = formValue(formData, "password");

  try {
    const currentSettings = await prisma.erpSettings.findUnique({
      where: { id: ERP_SETTINGS_ID },
      select: { passwordCiphertext: true }
    });

    const passwordCiphertext = password ? encryptSecret(password) : currentSettings?.passwordCiphertext ?? null;

    await prisma.erpSettings.upsert({
      where: { id: ERP_SETTINGS_ID },
      update: {
        brand: brand || null,
        version: version || null,
        sqlServerAddress: sqlServerAddress || null,
        databaseName: databaseName || null,
        defaultCompanyDatabase: defaultCompanyDatabase || null,
        defaultCompanyName: defaultCompanyName || null,
        defaultPeriodCode: defaultPeriodCode || null,
        username: username || null,
        passwordCiphertext
      },
      create: {
        id: ERP_SETTINGS_ID,
        brand: brand || null,
        version: version || null,
        sqlServerAddress: sqlServerAddress || null,
        databaseName: databaseName || null,
        defaultCompanyDatabase: defaultCompanyDatabase || null,
        defaultCompanyName: defaultCompanyName || null,
        defaultPeriodCode: defaultPeriodCode || null,
        username: username || null,
        passwordCiphertext
      }
    });

    safeRevalidatePath("/ayarlar");

    return {
      ok: true,
      message: "ERP ayarları uygulama veritabanında güvenli şekilde saklandı.",
      settings: {
        brand,
        version,
        sqlServerAddress,
        databaseName,
        defaultCompanyDatabase,
        defaultCompanyName,
        defaultPeriodCode,
        username,
        hasPassword: Boolean(passwordCiphertext)
      }
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "ERP ayarları kaydedilemedi."
    };
  }
}

export async function discoverSavedErpCompanies() {
  try {
    const settings = await prisma.erpSettings.findUnique({
      where: { id: ERP_SETTINGS_ID },
      select: {
        sqlServerAddress: true,
        username: true,
        passwordCiphertext: true
      }
    });

    if (!settings) {
      return { ok: false, message: "Şirket listesini almak için önce ERP ayarlarını kaydedin.", companies: [] };
    }

    const password = settings.passwordCiphertext ? decryptSecret(settings.passwordCiphertext) : "";
    return discoverLinkCompanyDatabases({
      sqlServerAddress: settings.sqlServerAddress ?? "",
      username: settings.username ?? "",
      password
    });
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "ERP şirket listesi alınamadı.",
      companies: []
    };
  }
}

export async function testSavedErpConnection() {
  try {
    const settings = await prisma.erpSettings.findUnique({
      where: { id: ERP_SETTINGS_ID },
      select: {
        sqlServerAddress: true,
        databaseName: true,
        username: true,
        passwordCiphertext: true
      }
    });

    if (!settings) {
      return { ok: false, message: "Bağlantı testi için önce ERP ayarlarını kaydedin." };
    }

    const password = settings.passwordCiphertext ? decryptSecret(settings.passwordCiphertext) : "";
    const result = await testErpSqlConnection({
      sqlServerAddress: settings.sqlServerAddress ?? "",
      databaseName: settings.databaseName ?? "",
      username: settings.username ?? "",
      password
    });

    return result;
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "ERP bağlantı testi çalıştırılamadı."
    };
  }
}
