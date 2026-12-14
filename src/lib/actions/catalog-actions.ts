"use server";

import { MarketplaceCode } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { marketplaceDefinitions } from "@/lib/marketplaces";
import { parseCatalogWorkbooks } from "@/lib/products/parser";
import { prisma } from "@/lib/prisma";

const cancelledCatalogImportTokens = new Set<string>();

function marketplaceName(code: string) {
  return marketplaceDefinitions.find((marketplace) => marketplace.code === code)?.name ?? code;
}

function isSupportedExcelFile(file: File) {
  return /\.(xlsx|xls)$/i.test(file.name);
}

async function parseCatalogFiles(files: File[]) {
  if (!files.length) {
    return { ok: false, message: "Excel dosyası bulunamadı.", parsed: undefined };
  }

  const unsupportedFile = files.find((file) => !isSupportedExcelFile(file));
  if (unsupportedFile) {
    return { ok: false, message: "Desteklenmeyen dosya tipi. Lütfen .xlsx veya .xls uzantılı katalog dosyası seçin.", parsed: undefined };
  }

  try {
    const buffers = await Promise.all(files.map(async (file) => Buffer.from(await file.arrayBuffer())));
    const parsed = await parseCatalogWorkbooks(buffers);
    return { ok: true, message: "", parsed };
  } catch {
    return { ok: false, message: "Katalog dosyası desteklenen platform formatlarıyla uyumlu değil.", parsed: undefined };
  }
}

function getCatalogFiles(formData: FormData) {
  const files = formData.getAll("files").filter((file): file is File => file instanceof File && file.size > 0);
  const singleFile = formData.get("file");

  if (!files.length && singleFile instanceof File && singleFile.size > 0) {
    files.push(singleFile);
  }

  return files;
}

async function countExistingProducts(marketplaceCode: MarketplaceCode, productCodes: string[]) {
  const marketplace = await prisma.marketplace.findUnique({ where: { code: marketplaceCode } });
  if (!marketplace) return 0;

  return prisma.product.count({
    where: {
      marketplaceId: marketplace.id,
      productCode: { in: productCodes }
    }
  });
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

function uniqueProductsByCode(products: NonNullable<Awaited<ReturnType<typeof parseCatalogFiles>>["parsed"]>["products"]) {
  const productsByCode = new Map<string, typeof products[number]>();
  for (const product of products) {
    if (product.productCode) productsByCode.set(product.productCode, product);
  }

  return [...productsByCode.values()];
}

async function findExistingProductCodes(marketplaceId: string, productCodes: string[]) {
  const existingCodes = new Set<string>();
  for (const productCodeChunk of chunk(productCodes, 900)) {
    const products = await prisma.product.findMany({
      where: {
        marketplaceId,
        productCode: { in: productCodeChunk }
      },
      select: { productCode: true }
    });
    products.forEach((product) => existingCodes.add(product.productCode));
  }

  return existingCodes;
}

function isCatalogImportCancelled(importToken: string) {
  return Boolean(importToken && cancelledCatalogImportTokens.has(importToken));
}

async function cancelCatalogImportResult(importToken: string, catalogId: string | undefined, importedCount: number) {
  if (catalogId) {
    await prisma.productCatalog.deleteMany({
      where: { id: catalogId }
    });
  }

  cancelledCatalogImportTokens.delete(importToken);
  revalidatePath("/katalog");

  return {
    ok: false,
    message: importedCount
      ? `Katalog aktarımı iptal edildi. Bu aktarımda yazılan ${importedCount} ürün geri alındı.`
      : "Katalog aktarımı iptal edildi.",
    warnings: []
  };
}

export async function analyzeCatalogUpload(formData: FormData) {
  const files = getCatalogFiles(formData);
  if (!files.length) {
    return { ok: false, message: "Excel dosyası bulunamadı.", platformName: "", productCount: 0, existingCount: 0, warnings: [] };
  }

  const parsedFile = await parseCatalogFiles(files);
  if (!parsedFile.ok || !parsedFile.parsed) {
    return { ok: false, message: parsedFile.message, platformName: "", productCount: 0, existingCount: 0, warnings: [] };
  }

  const existingCount = await countExistingProducts(parsedFile.parsed.marketplace as MarketplaceCode, parsedFile.parsed.products.map((product) => product.productCode));

  return {
    ok: parsedFile.parsed.products.length > 0,
    message: `${marketplaceName(parsedFile.parsed.marketplace)} platformundan gelen ${parsedFile.parsed.products.length} ürün analiz edildi.`,
    platformName: marketplaceName(parsedFile.parsed.marketplace),
    productCount: parsedFile.parsed.products.length,
    existingCount,
    importToken: randomUUID(),
    warnings: parsedFile.parsed.warnings
  };
}

export async function importCatalogProducts(formData: FormData) {
  const files = getCatalogFiles(formData);
  const overwriteExisting = formData.get("duplicateMode") === "overwrite";
  const importToken = String(formData.get("importToken") ?? "");
  if (!files.length) {
    return { ok: false, message: "Excel dosyası bulunamadı.", warnings: [] };
  }

  const parsedFile = await parseCatalogFiles(files);
  if (!parsedFile.ok || !parsedFile.parsed) {
    return { ok: false, message: parsedFile.message, warnings: [] };
  }

  if (isCatalogImportCancelled(importToken)) {
    cancelledCatalogImportTokens.delete(importToken);
    return { ok: false, message: "Katalog aktarımı iptal edildi.", warnings: [] };
  }

  const marketplace = await prisma.marketplace.findUniqueOrThrow({ where: { code: parsedFile.parsed.marketplace as MarketplaceCode } });
  const uniqueProducts = uniqueProductsByCode(parsedFile.parsed.products);
  const productCodes = uniqueProducts.map((product) => product.productCode);

  if (overwriteExisting) {
    for (const productCodeChunk of chunk(productCodes, 900)) {
      if (isCatalogImportCancelled(importToken)) {
        cancelledCatalogImportTokens.delete(importToken);
        revalidatePath("/katalog");
        return { ok: false, message: "Katalog aktarımı iptal edildi.", warnings: [] };
      }

      await prisma.product.deleteMany({
        where: {
          marketplaceId: marketplace.id,
          productCode: { in: productCodeChunk }
        }
      });
    }
  }

  const existingCodes = overwriteExisting ? new Set<string>() : await findExistingProductCodes(marketplace.id, productCodes);
  const productsToCreate = uniqueProducts.filter((product) => !existingCodes.has(product.productCode));

  if (!productsToCreate.length) {
    revalidatePath("/katalog");
    return { ok: true, message: "Aktarılacak yeni ürün bulunamadı.", marketplace: parsedFile.parsed.marketplace, warnings: parsedFile.parsed.warnings };
  }

  const catalog = await prisma.productCatalog.create({
    data: {
      marketplaceId: marketplace.id,
      name: `${marketplace.name} katalog aktarımı`,
      sourceName: files.map((file) => file.name).join(", ")
    }
  });

  let importedCount = 0;
  let catalogId: string | undefined = catalog.id;
  for (const productChunk of chunk(productsToCreate, 500)) {
    if (isCatalogImportCancelled(importToken)) {
      return cancelCatalogImportResult(importToken, catalogId, importedCount);
    }

    const result = await prisma.product.createMany({
      data: productChunk.map((product) => ({
        catalogId: catalog.id,
        marketplaceId: marketplace.id,
        productCode: product.productCode,
        barcode: product.barcode,
        name: product.name,
        salesUrl: product.salesUrl,
        imageUrl: product.imageUrl,
        listPrice: product.listPrice,
        vatRate: product.vatRate
      }))
    });
    importedCount += result.count;
  }
  catalogId = undefined;

  cancelledCatalogImportTokens.delete(importToken);
  revalidatePath("/katalog");
  return { ok: true, message: `${importedCount} ürün kataloğa aktarıldı.`, marketplace: parsedFile.parsed.marketplace, warnings: parsedFile.parsed.warnings };
}

export async function cancelCatalogImport(importToken: string) {
  if (!importToken) {
    return { ok: false, message: "İptal edilecek katalog aktarımı bulunamadı." };
  }

  cancelledCatalogImportTokens.add(importToken);
  return { ok: true, message: "Katalog aktarımı için iptal isteği gönderildi." };
}

export async function deleteCatalogProductsByIds(productIds: string[]) {
  const safeIds = productIds.filter(Boolean);
  if (!safeIds.length) {
    return { ok: false, message: "Silinecek ürün seçilmedi.", deletedCount: 0 };
  }

  const result = await prisma.product.deleteMany({
    where: {
      id: { in: safeIds }
    }
  });

  revalidatePath("/katalog");
  return { ok: true, message: `${result.count} ürün katalogdan silindi.`, deletedCount: result.count };
}
