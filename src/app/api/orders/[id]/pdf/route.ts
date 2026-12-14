import { NextResponse } from "next/server";
import { createOrderPdf } from "@/lib/pdf/order-pdf";
import { getOrderById } from "@/lib/orders/repository";
import type { NormalizedOrder } from "@/lib/orders/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const order = await getOrderById(id);

  if (!order || !order.totals) {
    return NextResponse.json({ message: "Sipariş bulunamadı." }, { status: 404 });
  }

  const normalized: NormalizedOrder = {
    marketplace: order.marketplace.code,
    orderNumber: order.orderNumber,
    packageNumber: order.packageNumber ?? undefined,
    cargoCompany: order.cargoCompany ?? undefined,
    cargoCode: order.cargoCode ?? undefined,
    status: order.status ?? undefined,
    orderDate: order.orderDate ?? undefined,
    dueDate: order.dueDate ?? undefined,
    shippedAt: order.shippedAt ?? undefined,
    deliveredAt: order.deliveredAt ?? undefined,
    customerName: order.customerName,
    customerEmail: order.customerEmail ?? undefined,
    customerPhone: order.customerPhone ?? undefined,
    shippingAddress: order.shippingAddress ?? undefined,
    invoiceAddress: order.invoiceAddress ?? undefined,
    invoiceCustomer: order.invoiceCustomer ?? undefined,
    invoiceTitle: order.invoiceTitle ?? undefined,
    invoiceTaxNumber: order.invoiceTaxNumber ?? undefined,
    invoiceTaxOffice: order.invoiceTaxOffice ?? undefined,
    country: order.country ?? undefined,
    customerNote: order.customerNote ?? undefined,
    sellerPrivateNote: order.sellerPrivateNote ?? undefined,
    items: order.items.map((item) => ({
      barcode: item.barcode ?? undefined,
      productCode: item.productCode ?? undefined,
      productName: item.productName,
      brand: item.brand ?? undefined,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      salesAmount: Number(item.salesAmount),
      discountAmount: Number(item.discountAmount),
      marketplaceDiscount: Number(item.marketplaceDiscount),
      commissionRate: item.commissionRate === null ? undefined : Number(item.commissionRate),
      vatRate: item.vatRate === null ? undefined : Number(item.vatRate),
      invoiceAmount: Number(item.invoiceAmount),
      gtipCode: item.gtipCode ?? undefined,
      imageUrl: item.imageUrl ?? undefined,
      productUrl: item.productUrl ?? undefined,
      rawPayload: item.rawPayload && typeof item.rawPayload === "object" && !Array.isArray(item.rawPayload) ? (item.rawPayload as Record<string, unknown>) : undefined
    })),
    totals: {
      subtotal: Number(order.totals.subtotal),
      discountTotal: Number(order.totals.discountTotal),
      marketplaceDiscount: Number(order.totals.marketplaceDiscount),
      commissionTotal: Number(order.totals.commissionTotal),
      vatBase: Number(order.totals.vatBase),
      vatTotal: Number(order.totals.vatTotal),
      grandTotal: Number(order.totals.grandTotal)
    },
    rawPayload: order.rawPayload && typeof order.rawPayload === "object" && !Array.isArray(order.rawPayload) ? (order.rawPayload as Record<string, unknown>) : undefined
  };

  const pdf = await createOrderPdf(normalized);
  const body = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;

  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="siparis-${order.orderNumber}.pdf"`
    }
  });
}
