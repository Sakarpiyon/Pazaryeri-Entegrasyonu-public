import { existsSync, readFileSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, PDFImage, PDFPage, rgb } from "pdf-lib";
import { getBillingInfo } from "@/lib/orders/billing";
import { getCorporateInvoiceLabel, getCustomerNote } from "@/lib/orders/details";
import { formatItemQuantity } from "@/lib/orders/items";
import type { NormalizedOrder } from "@/lib/orders/types";
import { formatDate, formatMoney } from "@/lib/utils";

const pageMargin = 36;
const pageWidth = 595.28;
const pageHeight = 841.89;
const panel = rgb(0.96, 0.96, 0.94);
const panelStrong = rgb(0.91, 0.92, 0.88);
const border = rgb(0.78, 0.78, 0.72);
const text = rgb(0.1, 0.1, 0.09);
const muted = rgb(0.42, 0.42, 0.38);

type PdfFonts = {
  regular: PDFFont;
  bold: PDFFont;
};

type ImageCache = Map<string, PDFImage | null>;

export function formatPdfPageLabel(pageNumber: number, totalPages: number) {
  return `Sayfa ${pageNumber}/${totalPages}`;
}

async function loadFonts(document: PDFDocument): Promise<PdfFonts> {
  document.registerFontkit(fontkit);
  const regularPath = "C:\\Windows\\Fonts\\arial.ttf";
  const boldPath = "C:\\Windows\\Fonts\\arialbd.ttf";

  if (existsSync(regularPath) && existsSync(boldPath)) {
    return {
      regular: await document.embedFont(readFileSync(regularPath)),
      bold: await document.embedFont(readFileSync(boldPath))
    };
  }

  const regular = await document.embedFont("Helvetica");
  const bold = await document.embedFont("Helvetica-Bold");
  return { regular, bold };
}

function drawText(page: PDFPage, value: string, x: number, y: number, font: PDFFont, size: number, color = text) {
  page.drawText(value || "-", { x, y, font, size, color });
}

function drawRightText(page: PDFPage, value: string, rightX: number, y: number, font: PDFFont, size: number, color = text) {
  const textValue = value || "-";
  page.drawText(textValue, { x: rightX - font.widthOfTextAtSize(textValue, size), y, font, size, color });
}

async function loadRemoteImage(document: PDFDocument, url: string | undefined, cache: ImageCache) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  if (cache.has(url)) return cache.get(url) ?? null;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      cache.set(url, null);
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const bytes = new Uint8Array(await response.arrayBuffer());
    const image = contentType.includes("png") || /\.png($|\?)/i.test(url)
      ? await document.embedPng(bytes)
      : await document.embedJpg(bytes);
    cache.set(url, image);
    return image;
  } catch {
    cache.set(url, null);
    return null;
  }
}

function drawThumbnail(page: PDFPage, image: PDFImage | null, x: number, y: number, size: number) {
  page.drawRectangle({ x, y, width: size, height: size, color: rgb(1, 1, 1), borderColor: border, borderWidth: 0.35 });
  if (!image) return;

  const scale = Math.min((size - 4) / image.width, (size - 4) / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  page.drawImage(image, {
    x: x + (size - width) / 2,
    y: y + (size - height) / 2,
    width,
    height
  });
}

function wrapText(value: string, font: PDFFont, size: number, maxWidth: number) {
  const words = (value || "-").split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, 4);
}

function drawInlineField(page: PDFPage, fonts: PdfFonts, label: string, value: string | undefined | null, x: number, y: number, width: number) {
  drawText(page, label.toLocaleUpperCase("tr-TR"), x, y + 12, fonts.regular, 6.7, muted);
  drawText(page, wrapText(value || "-", fonts.bold, 8.2, width)[0], x, y, fonts.bold, 8.2);
}

function drawTextBlock(page: PDFPage, fonts: PdfFonts, label: string, value: string | undefined | null, x: number, y: number, width: number) {
  drawText(page, label.toLocaleUpperCase("tr-TR"), x, y + 23, fonts.regular, 6.7, muted);
  const lines = wrapText(value || "-", fonts.regular, 8.2, width);
  lines.slice(0, 2).forEach((line, index) => drawText(page, line, x, y + 10 - index * 10, fonts.regular, 8.2));
}

function drawMultilineField(page: PDFPage, fonts: PdfFonts, label: string, value: string | undefined | null, x: number, y: number, width: number) {
  drawText(page, label.toLocaleUpperCase("tr-TR"), x, y + 20, fonts.regular, 6.7, muted);
  const lines = wrapText(value || "-", fonts.regular, 8.2, width);
  lines.slice(0, 2).forEach((line, index) => drawText(page, line, x, y + 8 - index * 10, fonts.regular, 8.2));
}

function drawTotalsBox(page: PDFPage, fonts: PdfFonts, x: number, y: number, width: number, label: string, value: number, strong = false) {
  page.drawRectangle({ x, y, width, height: 44, color: panelStrong, borderColor: border, borderWidth: 0.5 });
  drawText(page, label.toLocaleUpperCase("tr-TR"), x + 10, y + 27, fonts.regular, 7.5, muted);
  drawText(page, formatMoney(value), x + 10, y + 10, strong ? fonts.bold : fonts.regular, strong ? 11 : 10);
}

function drawHeader(page: PDFPage, fonts: PdfFonts, order: NormalizedOrder) {
  const headerHeight = 38;
  const headerY = pageHeight - pageMargin - headerHeight;
  page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: pageMargin, y: headerY, width: pageWidth - pageMargin * 2, height: headerHeight, color: panel, borderColor: border, borderWidth: 0.5 });
  drawText(page, `${order.marketplace} Sipariş Formu`, pageMargin + 10, headerY + 16, fonts.bold, 12.5);
  drawText(page, `Sipariş No: ${order.orderNumber}`, pageMargin + 185, headerY + 17, fonts.regular, 8.2, muted);
  drawText(page, `Sipariş Tarihi: ${formatDate(order.orderDate)}`, pageMargin + 315, headerY + 17, fonts.regular, 8.2, muted);
  return headerY - 12;
}

function drawPageNumbers(document: PDFDocument, fonts: PdfFonts) {
  const pages = document.getPages();
  const totalPages = pages.length;
  const headerY = pageHeight - pageMargin - 38;

  pages.forEach((page, index) => {
    const pageLabel = formatPdfPageLabel(index + 1, totalPages);
    drawText(page, pageLabel, pageWidth - pageMargin - 10 - fonts.bold.widthOfTextAtSize(pageLabel, 8.2), headerY + 17, fonts.bold, 8.2, muted);
  });
}

function drawItemTableHeader(page: PDFPage, fonts: PdfFonts, y: number, contentWidth: number) {
  page.drawRectangle({ x: pageMargin, y: y - 22, width: contentWidth, height: 24, color: panelStrong, borderColor: border, borderWidth: 0.5 });
  drawText(page, "Görsel", pageMargin + 8, y - 13, fonts.bold, 7.2, muted);
  drawText(page, "Ürün Kodu", pageMargin + 48, y - 13, fonts.bold, 7.2, muted);
  drawText(page, "Ürün Adı/Açıklaması", pageMargin + 118, y - 13, fonts.bold, 7.2, muted);
  drawRightText(page, "Miktar", pageMargin + 402, y - 13, fonts.bold, 7.5, muted);
  drawRightText(page, "Birim Fiyat", pageMargin + 468, y - 13, fonts.bold, 7.5, muted);
  drawRightText(page, "Net Tutar", pageMargin + 510, y - 13, fonts.bold, 7.5, muted);
  return y - 26;
}

export async function createOrderPdf(order: NormalizedOrder) {
  const document = await PDFDocument.create();
  const fonts = await loadFonts(document);
  const imageCache: ImageCache = new Map();
  let page = document.addPage([pageWidth, pageHeight]);
  let y = drawHeader(page, fonts, order);

  const billingInfo = getBillingInfo(order);
  const customerNote = getCustomerNote(order);
  const corporateInvoiceLabel = getCorporateInvoiceLabel(order);
  const contentWidth = pageWidth - pageMargin * 2;
  const rowGap = 48;
  drawInlineField(page, fonts, "Müşteri Adı", order.customerName, pageMargin, y - 18, 136);
  drawInlineField(page, fonts, "Sipariş Durumu", order.status, pageMargin + 148, y - 18, 82);
  drawInlineField(page, fonts, "Teslim Tarihi", formatDate(order.deliveredAt), pageMargin + 242, y - 18, 80);
  drawInlineField(page, fonts, "Telefon", order.customerPhone, pageMargin + 334, y - 18, 86);
  drawInlineField(page, fonts, "Kargo", [order.cargoCompany, order.cargoCode].filter(Boolean).join(" / "), pageMargin + 432, y - 18, 91);

  y -= rowGap;
  drawTextBlock(page, fonts, "Teslimat Adresi", order.shippingAddress, pageMargin, y - 8, contentWidth);

  y -= 48;
  drawInlineField(page, fonts, "E-posta", order.customerEmail, pageMargin, y, 260);
  drawInlineField(page, fonts, "Kurumsal Faturalı Sipariş", corporateInvoiceLabel, pageMargin + 276, y, 150);

  y -= 38;
  drawText(page, "Fatura Bilgileri", pageMargin, y, fonts.bold, 12);
  y -= 32;
  const invoiceGap = 8;
  const invoiceNameWidth = 248;
  const invoiceTaxWidth = 126;
  const invoiceOfficeWidth = contentWidth - invoiceNameWidth - invoiceTaxWidth - invoiceGap * 2;
  drawInlineField(page, fonts, "Faturalanacak İsim/Ünvan", billingInfo.invoiceName, pageMargin, y, invoiceNameWidth);
  drawInlineField(page, fonts, "TCKN/Vergi No", billingInfo.taxNumber, pageMargin + invoiceNameWidth + invoiceGap, y, invoiceTaxWidth);
  drawInlineField(page, fonts, "Vergi Dairesi", billingInfo.taxOffice, pageMargin + invoiceNameWidth + invoiceGap + invoiceTaxWidth + invoiceGap, y, invoiceOfficeWidth);

  y -= 36;
  drawMultilineField(page, fonts, "Faturalanacak Adres", billingInfo.invoiceAddress, pageMargin, y, contentWidth);

  y -= 46;
  if (customerNote) {
    page.drawRectangle({ x: pageMargin, y, width: contentWidth, height: 34, color: panel, borderColor: border, borderWidth: 0.5 });
    drawText(page, "SİPARİŞE ÖZEL MÜŞTERİ NOTU", pageMargin + 8, y + 20, fonts.regular, 7, muted);
    drawText(page, wrapText(customerNote, fonts.regular, 8.2, contentWidth - 16)[0], pageMargin + 8, y + 8, fonts.regular, 8.2);
    y -= 42;
  }

  if (order.sellerPrivateNote) {
    page.drawRectangle({ x: pageMargin, y, width: contentWidth, height: 34, color: panel, borderColor: border, borderWidth: 0.5 });
    drawText(page, "SİPARİŞE ÖZEL SATICI NOTU", pageMargin + 8, y + 20, fonts.regular, 7, muted);
    drawText(page, wrapText(order.sellerPrivateNote, fonts.regular, 8.2, contentWidth - 16)[0], pageMargin + 8, y + 8, fonts.regular, 8.2);
    y -= 42;
  }

  y -= 30;
  drawText(page, "Sipariş Ürün Detayları", pageMargin, y, fonts.bold, 13);
  y -= 12;
  y = drawItemTableHeader(page, fonts, y, contentWidth);

  for (const item of order.items) {
    if (y < 116) {
      page = document.addPage([pageWidth, pageHeight]);
      y = drawHeader(page, fonts, order);
      drawText(page, "Sipariş Ürün Detayları", pageMargin, y, fonts.bold, 13);
      y -= 12;
      y = drawItemTableHeader(page, fonts, y, contentWidth);
    }

    const itemHeight = 42;
    const image = await loadRemoteImage(document, item.imageUrl, imageCache);
    page.drawLine({ start: { x: pageMargin, y }, end: { x: pageMargin + contentWidth, y }, color: border, thickness: 0.35 });
    drawThumbnail(page, image, pageMargin + 8, y - 37, 32);
    drawText(page, wrapText(item.productCode ?? item.barcode ?? "-", fonts.bold, 7.5, 62)[0], pageMargin + 48, y - 24, fonts.bold, 7.5);
    drawText(page, wrapText(item.productName, fonts.regular, 7.8, 230)[0], pageMargin + 118, y - 24, fonts.regular, 7.8);
    drawRightText(page, formatItemQuantity(item), pageMargin + 402, y - 24, fonts.regular, 8);
    drawRightText(page, formatMoney(item.unitPrice), pageMargin + 468, y - 24, fonts.regular, 8);
    drawRightText(page, formatMoney(item.invoiceAmount), pageMargin + 510, y - 24, fonts.bold, 8);
    y -= itemHeight;
  }

  if (y < 96) {
    page = document.addPage([pageWidth, pageHeight]);
    y = drawHeader(page, fonts, order);
  }

  y -= 4;
  const totalGap = 8;
  const totalWidth = (contentWidth - totalGap * 3) / 4;
  drawTotalsBox(page, fonts, pageMargin, y - 44, totalWidth, "Ara Toplam", order.totals.subtotal);
  drawTotalsBox(page, fonts, pageMargin + (totalWidth + totalGap), y - 44, totalWidth, "İndirim", order.totals.discountTotal + order.totals.marketplaceDiscount);
  drawTotalsBox(page, fonts, pageMargin + (totalWidth + totalGap) * 2, y - 44, totalWidth, "KDV", order.totals.vatTotal);
  drawTotalsBox(page, fonts, pageMargin + (totalWidth + totalGap) * 3, y - 44, totalWidth, "Genel Toplam", order.totals.grandTotal, true);

  drawPageNumbers(document, fonts);

  return document.save();
}
