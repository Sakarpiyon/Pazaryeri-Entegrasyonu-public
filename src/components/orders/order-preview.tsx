"use client";

import { Mail, Printer, StickyNote, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getBillingInfo } from "@/lib/orders/billing";
import { getCorporateInvoiceLabel } from "@/lib/orders/details";
import type { NormalizedOrder } from "@/lib/orders/types";
import { formatDate, formatMoney } from "@/lib/utils";

type SerializableOrder = Omit<NormalizedOrder, "orderDate" | "dueDate" | "shippedAt" | "deliveredAt"> & {
  orderDate?: string;
  dueDate?: string;
  shippedAt?: string;
  deliveredAt?: string;
};

export function OrderPreview({ orders }: { orders: SerializableOrder[] }) {
  return (
    <div className="space-y-4">
      {orders.map((order) => {
        const billingInfo = getBillingInfo(order);
        const corporateInvoiceLabel = getCorporateInvoiceLabel(order);

        return (
        <Card key={`${order.orderNumber}-${order.packageNumber ?? ""}`}>
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="text-xs font-medium uppercase text-[var(--muted)]">{order.marketplace}</div>
                <h3 className="mt-1 text-lg font-semibold">Sipariş {order.orderNumber}</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {order.customerName} · {formatDate(order.orderDate)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" title="PDF indir">
                  <FileDown size={16} />
                  PDF
                </Button>
                <Button type="button" variant="secondary" title="Yazdır" onClick={() => window.print()}>
                  <Printer size={16} />
                  Yazdır
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  title="Yerel e-posta uygulamasında aç"
                  onClick={() => {
                    window.location.href = `mailto:${order.customerEmail ?? ""}?subject=Sipariş ${order.orderNumber}`;
                  }}
                >
                  <Mail size={16} />
                  E-posta
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <Info label="Teslimat Adresi" value={order.shippingAddress} className="md:col-span-2" />
              <Info label="Kurumsal Faturalı Sipariş" value={corporateInvoiceLabel} />
              <Info label="Teslim Tarihi" value={formatDate(order.deliveredAt)} />
              <Info label="E-posta" value={order.customerEmail} />
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold">Fatura Bilgileri</h3>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Info label="Faturalanacak İsim/Unvan" value={billingInfo.invoiceName} />
                <Info label="Fatura Adresi" value={billingInfo.invoiceAddress} />
                <Info label="TCKN/Vergi No" value={billingInfo.taxNumber} />
                <Info label="Vergi Dairesi" value={billingInfo.taxOffice} />
              </div>
            </div>
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-medium">
                <StickyNote size={16} />
                Siparişe Özel Satıcı Notu
              </span>
              <textarea
                className="min-h-20 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3 text-sm outline-none focus:border-[var(--primary)]"
                placeholder="Hazırlama, irsaliye veya fatura süreci için not girin."
              />
            </label>
            <div className="overflow-x-auto rounded-md border border-[var(--border)]">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead className="bg-[var(--panel-strong)] text-left">
                  <tr>
                    <th className="p-3">Kod</th>
                    <th className="p-3">Ürün</th>
                    <th className="p-3 text-right">Adet</th>
                    <th className="p-3 text-right">Birim</th>
                    <th className="p-3 text-right">KDV</th>
                    <th className="p-3 text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, index) => (
                    <tr key={`${item.productCode}-${index}`} className="border-t border-[var(--border)]">
                      <td className="p-3">{item.productCode ?? item.barcode ?? "-"}</td>
                      <td className="p-3">{item.productName}</td>
                      <td className="p-3 text-right">{item.quantity}</td>
                      <td className="p-3 text-right">{formatMoney(item.unitPrice)}</td>
                      <td className="p-3 text-right">%{item.vatRate ?? 0}</td>
                      <td className="p-3 text-right">{formatMoney(item.invoiceAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              <Total label="Ara Toplam" value={order.totals.subtotal} />
              <Total label="İndirim" value={order.totals.discountTotal + order.totals.marketplaceDiscount} />
              <Total label="KDV" value={order.totals.vatTotal} />
              <Total label="Genel Toplam" value={order.totals.grandTotal} strong />
            </div>
          </CardBody>
        </Card>
      );
      })}
    </div>
  );
}

function Info({ label, value, className }: { label: string; value?: string; className?: string }) {
  return (
    <div className={`rounded-md bg-[var(--panel-strong)] p-3 ${className ?? ""}`}>
      <div className="text-xs font-medium uppercase text-[var(--muted)]">{label}</div>
      <div className="mt-1 text-sm">{value || "-"}</div>
    </div>
  );
}

function Total({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="rounded-md bg-[var(--panel-strong)] p-3">
      <div className="text-xs font-medium uppercase text-[var(--muted)]">{label}</div>
      <div className={strong ? "mt-1 text-lg font-semibold" : "mt-1 text-base font-medium"}>{formatMoney(value)}</div>
    </div>
  );
}
