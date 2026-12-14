"use server";

import { MarketplaceCode } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { sha256 } from "@/lib/hash";
import { recalculateOrderTotals } from "@/lib/orders/calculations";
import { parseOrderWorkbook } from "@/lib/orders/parser";
import { ensureDefaultData, saveParsedOrders, splitDuplicateOrders } from "@/lib/orders/repository";
import { prisma } from "@/lib/prisma";
import { marketplaceDefinitions } from "@/lib/marketplaces";

function safeRevalidatePath(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // Next request context'i dışında çalışan doğrulama scriptlerinde revalidatePath kullanılamaz.
  }
}

function isSupportedExcelFile(file: File) {
  return /\.(xlsx|xls)$/i.test(file.name);
}

function friendlyUploadError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (/password|encrypted|decrypt|şifre/i.test(message)) {
    return "Bu Excel dosyası şifreli görünüyor. Lütfen şifresiz bir sipariş dosyası yükleyin.";
  }

  if (/zip|invalid|unsupported|corrupt|end of data|bad/i.test(message)) {
    return "Dosya okunamadı. Excel dosyası bozuk, eksik indirilmiş ya da desteklenmeyen bir formatta olabilir.";
  }

  if (/pazaryerine ait|anlaşılamadı|başlık/i.test(message)) {
    return "Dosya yapısı desteklenen pazaryeri sipariş formatlarıyla uyumlu değil.";
  }

  return "Sipariş dosyası işlenirken beklenmeyen bir hata oluştu. Lütfen dosyanın doğru Excel sipariş çıktısı olduğundan emin olun.";
}

function processedOrdersMessage(orderNumbers: string[]) {
  const preview = orderNumbers.slice(0, 5).join(", ");
  const suffix = orderNumbers.length > 5 ? ", ..." : "";
  return `${orderNumbers.length} sipariş işlendi. Sipariş No: ${preview}${suffix}`;
}

function marketplaceName(code: string) {
  return marketplaceDefinitions.find((marketplace) => marketplace.code === code)?.name ?? code;
}

async function parseOrderFile(file: File) {
  if (!isSupportedExcelFile(file)) {
    return {
      ok: false,
      fileName: file.name,
      importedOrderNumbers: [] as string[],
      duplicateOrderNumbers: [] as string[],
      parserWarnings: [] as string[],
      uploadId: undefined,
      message: "Desteklenmeyen dosya tipi. Lütfen .xlsx veya .xls uzantılı bir sipariş dosyası seçin.",
      parsed: undefined,
      orders: [],
      buffer: undefined
    };
  }

  let parsed;
  let orders;
  let buffer;

  try {
    buffer = Buffer.from(await file.arrayBuffer());
    parsed = await parseOrderWorkbook(buffer);
    orders = parsed.orders.map(recalculateOrderTotals);
  } catch (error) {
    return {
      ok: false,
      fileName: file.name,
      importedOrderNumbers: [],
      duplicateOrderNumbers: [],
      parserWarnings: [],
      uploadId: undefined,
      message: friendlyUploadError(error),
      parsed: undefined,
      orders: [],
      buffer: undefined
    };
  }

  if (!orders.length) {
    return {
      ok: false,
      fileName: file.name,
      importedOrderNumbers: [],
      duplicateOrderNumbers: [],
      parserWarnings: parsed.warnings,
      uploadId: undefined,
      message: "Dosya okundu ancak içinde aktarılabilir sipariş bulunamadı.",
      parsed,
      orders,
      buffer
    };
  }

  return {
    ok: true,
    fileName: file.name,
    importedOrderNumbers: [] as string[],
    duplicateOrderNumbers: [] as string[],
    parserWarnings: parsed.warnings,
    uploadId: undefined,
    message: "",
    parsed,
    orders,
    buffer
  };
}

async function processOrderFile(file: File, duplicateMode: "skip" | "overwrite" = "skip") {
  const parsedFile = await parseOrderFile(file);
  if (!parsedFile.ok || !parsedFile.parsed || !parsedFile.buffer) return parsedFile;
  const { parsed, orders, buffer } = parsedFile;

  const { duplicates, importable } = await splitDuplicateOrders({
    marketplace: parsed.marketplace as MarketplaceCode,
    orders
  });

  const ordersToSave = duplicateMode === "overwrite" ? orders : importable;

  if (!ordersToSave.length) {
    return {
      ok: false,
      fileName: file.name,
      importedOrderNumbers: [],
      duplicateOrderNumbers: duplicates.map((order) => order.orderNumber),
      parserWarnings: parsed.warnings,
      uploadId: undefined,
      message: `Dosyadaki tüm siparişler daha önce işlenmiş: ${duplicates.map((order) => order.orderNumber).join(", ")}`
    };
  }

  const uploadedFile = await saveParsedOrders({
    originalName: file.name,
    sha256: sha256(buffer),
    mimeType: file.type,
    size: file.size,
    marketplace: parsed.marketplace as MarketplaceCode,
    orders: ordersToSave,
    overwriteExisting: duplicateMode === "overwrite"
  });

  return {
    ok: true,
    fileName: file.name,
    importedOrderNumbers: ordersToSave.map((order) => order.orderNumber),
    duplicateOrderNumbers: duplicates.map((order) => order.orderNumber),
    parserWarnings: parsed.warnings,
    uploadId: uploadedFile.id,
    message: [
      processedOrdersMessage(ordersToSave.map((order) => order.orderNumber)),
      duplicates.length ? `Mükerrer atlandı: ${duplicates.map((order) => order.orderNumber).join(", ")}` : ""
    ]
      .filter(Boolean)
      .join(" ")
  };
}

export async function analyzeOrderUpload(formData: FormData) {
  const files = formData.getAll("files").filter((file): file is File => file instanceof File && file.size > 0);
  if (!files.length) return { ok: false, message: "Excel dosyası bulunamadı.", platformName: "", orderCount: 0, duplicateOrderNumbers: [], warnings: [] };

  const summaries = [];
  const warnings: string[] = [];
  for (const file of files) {
    const parsedFile = await parseOrderFile(file);
    if (!parsedFile.ok || !parsedFile.parsed) {
      warnings.push(`${file.name}: ${parsedFile.message}`);
      continue;
    }
    const { duplicates } = await splitDuplicateOrders({
      marketplace: parsedFile.parsed.marketplace as MarketplaceCode,
      orders: parsedFile.orders
    });
    summaries.push({
      fileName: file.name,
      marketplace: parsedFile.parsed.marketplace,
      platformName: marketplaceName(parsedFile.parsed.marketplace),
      orderCount: parsedFile.orders.length,
      duplicateOrderNumbers: duplicates.map((order) => order.orderNumber)
    });
    warnings.push(...parsedFile.parserWarnings.map((warning) => `${file.name}: ${warning}`));
  }

  const orderCount = summaries.reduce((total, summary) => total + summary.orderCount, 0);
  const duplicateOrderNumbers = Array.from(new Set(summaries.flatMap((summary) => summary.duplicateOrderNumbers)));
  const platformName = Array.from(new Set(summaries.map((summary) => summary.platformName))).join(", ");

  return {
    ok: orderCount > 0,
    message: orderCount > 0 ? `${platformName} platformundan gelen ${orderCount} sipariş analiz edildi.` : "Aktarılabilir sipariş bulunamadı.",
    platformName,
    orderCount,
    duplicateOrderNumbers,
    warnings
  };
}

export async function parseAndSaveOrders(formData: FormData) {
  const files = formData.getAll("files").filter((file): file is File => file instanceof File && file.size > 0);
  const fallbackFile = formData.get("file");
  if (fallbackFile instanceof File && fallbackFile.size > 0) files.push(fallbackFile);
  const duplicateMode = formData.get("duplicateMode") === "overwrite" ? "overwrite" : "skip";

  if (!files.length) {
    return { ok: false, message: "Excel dosyası bulunamadı.", uploadIds: [], warnings: [] };
  }

  const results = [];
  for (const file of files) {
    results.push(await processOrderFile(file, duplicateMode));
  }

  const importedOrderNumbers = results.flatMap((result) => result.importedOrderNumbers);
  const uploadIds = results.map((result) => result.uploadId).filter((id): id is string => Boolean(id));
  const warnings = results
    .flatMap((result) => [
      ...(result.duplicateOrderNumbers.length || !result.ok ? [`${result.fileName}: ${result.message}`] : []),
      ...result.parserWarnings.map((warning) => `${result.fileName}: ${warning}`)
    ]);

  safeRevalidatePath("/");

  if (!importedOrderNumbers.length) {
    return {
      ok: false,
      message: "Hiçbir sipariş aktarılmadı.",
      uploadIds,
      warnings
    };
  }

  return {
    ok: true,
    message: processedOrdersMessage(importedOrderNumbers),
    uploadIds,
    warnings
  };
}

export async function updateSellerNote(orderId: string, note: string) {
  const user = await ensureDefaultData();
  await prisma.order.update({
    where: { id: orderId },
    data: {
      sellerPrivateNote: note,
      actionLogs: {
        create: {
          action: "NOTE_UPDATE",
          detail: "Siparişe özel satıcı notu güncellendi.",
          userId: user.id
        }
      }
    }
  });

  safeRevalidatePath("/");
  safeRevalidatePath(`/siparisler/${orderId}`);
}

export async function updateSellerNoteFromForm(orderId: string, formData: FormData) {
  const note = String(formData.get("note") ?? "");
  await updateSellerNote(orderId, note);
}

export async function logOrderAction(orderId: string, action: "PREVIEW" | "PDF_DOWNLOAD" | "PRINT" | "MAILTO") {
  const user = await ensureDefaultData();
  await prisma.orderActionLog.create({
    data: {
      orderId,
      action,
      userId: user.id
    }
  });

  safeRevalidatePath("/");
}

export async function markOrderManuallyTransferredToErp(orderId: string) {
  const user = await ensureDefaultData();
  await prisma.order.update({
    where: { id: orderId },
    data: {
      erpTransferredAt: new Date(),
      erpTransferMode: "manual",
      actionLogs: {
        create: {
          action: "ERP_MANUAL_TRANSFER",
          detail: "ERP uygulamasına aktarımın elle yapıldığı kullanıcı tarafından onaylandı.",
          userId: user.id
        }
      }
    }
  });

  safeRevalidatePath("/");
  safeRevalidatePath(`/siparisler/${orderId}`);

  return { ok: true, message: "Sipariş ERP uygulamasına aktarılmış olarak işaretlendi." };
}

export async function markOrderNotTransferredToErp(orderId: string) {
  const user = await ensureDefaultData();
  await prisma.order.update({
    where: { id: orderId },
    data: {
      erpTransferredAt: null,
      erpTransferMode: null,
      actionLogs: {
        create: {
          action: "ERP_TRANSFER_RESET",
          detail: "ERP aktarım işareti kullanıcı onayıyla geri alındı.",
          userId: user.id
        }
      }
    }
  });

  safeRevalidatePath("/");
  safeRevalidatePath(`/siparisler/${orderId}`);

  return { ok: true, message: "Sipariş ERP uygulamasına aktarılmamış olarak işaretlendi." };
}

export async function deleteOrdersFromForm(formData: FormData) {
  const singleOrderId = String(formData.get("singleOrderId") ?? "");
  const selectedOrderIds = formData.getAll("orderId").map(String);
  const ids = singleOrderId ? [singleOrderId] : selectedOrderIds;
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));

  if (!uniqueIds.length) {
    return;
  }

  await prisma.order.deleteMany({
    where: {
      id: { in: uniqueIds }
    }
  });

  safeRevalidatePath("/");
}

export async function deleteOrdersByIds(orderIds: string[]) {
  const uniqueIds = Array.from(new Set(orderIds.filter(Boolean)));

  if (!uniqueIds.length) {
    return { ok: false, message: "Silinecek sipariş seçilmedi." };
  }

  await prisma.order.deleteMany({
    where: {
      id: { in: uniqueIds }
    }
  });

  safeRevalidatePath("/");

  return { ok: true, message: `${uniqueIds.length} sipariş silindi.` };
}
