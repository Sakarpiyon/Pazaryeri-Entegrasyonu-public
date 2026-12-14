import { ArrowLeft, ChevronLeft, ChevronRight, Mail, Printer, FileDown } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PrintOnLoad } from "@/components/orders/print-on-load";
import { ProductImageLink, ProductStoreLink } from "@/components/orders/product-image-link";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { updateSellerNoteFromForm } from "@/lib/actions/order-actions";
import { getBillingInfo } from "@/lib/orders/billing";
import { getCorporateInvoiceLabel, getCustomerNote } from "@/lib/orders/details";
import { formatItemQuantity } from "@/lib/orders/items";
import { getLatestParsedUploadId, getOrderById, getOrderNavigation, markOrderReviewed } from "@/lib/orders/repository";
import { formatDate, formatMoney } from "@/lib/utils";

export default async function OrderDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string; returnTo?: string }>;
}) {
  const { id } = await params;
  const { print, returnTo } = await searchParams;
  const backHref = safeReturnHref(returnTo);
  const listParams = listParamsFromReturnHref(backHref);
  const latestUploadId = listParams.recent && !listParams.uploadIds.length ? await getLatestParsedUploadId() : undefined;
  const navigation = await getOrderNavigation({
    currentOrderId: id,
    query: listParams.query,
    dateFrom: listParams.dateFrom,
    dateTo: listParams.dateTo,
    platforms: listParams.platforms,
    erpTransferStatus: listParams.erpTransferStatus,
    uploadIds: listParams.recent ? (listParams.uploadIds.length ? listParams.uploadIds : latestUploadId ? [latestUploadId] : []) : listParams.uploadIds,
    includeUnreviewed: listParams.recent,
    sortBy: listParams.sortBy,
    sortDir: listParams.sortDir
  });
  const order = await getOrderById(id);

  if (!order) notFound();
  await markOrderReviewed(order.id);
  const billingInfo = getBillingInfo(order);
  const customerNote = getCustomerNote(order);
  const corporateInvoiceLabel = getCorporateInvoiceLabel(order);

  return (
    <AppShell
      title={`Sipariş ${order.orderNumber}`}
      description="Sipariş önizleme, satıcı notu, yazdırma, PDF ve e-posta işlemleri."
      actions={
        <Button asChild variant="secondary">
          <Link href={backHref}>
            <ArrowLeft size={16} />
            Geri
          </Link>
        </Button>
      }
    >
      <PrintOnLoad enabled={print === "1"} />
      <div className="order-print-page space-y-4">
        <Card className="order-print-card">
          <CardHeader className="order-print-header">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="text-xs font-medium uppercase text-[var(--muted)]">{order.marketplace.name} Sipariş Formu</div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-semibold">Sipariş</h2>
                  <div className="flex items-center gap-2 text-lg font-semibold">
                    <span>{order.orderNumber}</span>
                    <CopyButton value={order.orderNumber} label="Sipariş Numarası" />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-2xl font-semibold">{order.customerName}</span>
                  <span className="text-sm text-[var(--muted)]">Sipariş tarihi: {formatDate(order.orderDate)}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <Button asChild variant="secondary">
                  <a href={`/api/orders/${order.id}/pdf`}>
                    <FileDown size={16} />
                    PDF
                  </a>
                </Button>
                <Button asChild variant="secondary">
                  <Link href={`/siparisler/${order.id}?print=1`} target="_blank">
                    <Printer size={16} />
                    Yazdır
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <a href={`mailto:${order.customerEmail ?? ""}?subject=Sipariş ${order.orderNumber}`}>
                    <Mail size={16} />
                    E-posta
                  </a>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardBody className="order-print-body space-y-4">
            <div className="order-print-summary grid gap-3 md:grid-cols-3">
              <Info label="Sipariş Tarihi" value={formatDate(order.orderDate)} />
              <Info label="Müşteri Adı" value={order.customerName} copyable important />
              <Info label="Kargo Numarası" value={order.cargoCode} copyable />
              <Info label="Sipariş Durumu" value={order.status} />
              <Info label="ERP Aktarım Durumu" value={order.erpTransferredAt ? "ERP Uygulamasına Aktarıldı" : "ERP Uygulamasına Aktarılmadı"} important={Boolean(order.erpTransferredAt)} />
              <Info label="Teslim Tarihi" value={formatDate(order.deliveredAt)} />
              <Info label="Kargo Firması" value={order.cargoCompany} />
              <Info label="Kurumsal Faturalı Sipariş" value={corporateInvoiceLabel} important={corporateInvoiceLabel === "Evet"} />
              <Info label="Teslimat Adresi" value={order.shippingAddress} copyable className="md:col-span-2" />
              <Info label="E-posta" value={order.customerEmail} copyable />
              <Info label="Telefon" value={order.customerPhone} copyable />
            </div>

            <div className="order-print-section">
              <h2 className="mb-3 text-sm font-semibold">Fatura Bilgileri</h2>
              <div className="order-print-billing grid gap-3 lg:grid-cols-[minmax(220px,1fr)_minmax(260px,2fr)_minmax(180px,1fr)]">
                <Info label="Faturalanacak İsim/Unvan" value={billingInfo.invoiceName} copyable important />
                <Info label="Fatura Adresi" value={billingInfo.invoiceAddress} copyable />
                <div className="grid gap-3">
                  <Info label="TCKN/Vergi No" value={billingInfo.taxNumber} copyable />
                  <Info label="Vergi Dairesi" value={billingInfo.taxOffice} copyable />
                </div>
              </div>
            </div>

            <div className="order-print-section">
              <h2 className="mb-3 text-sm font-semibold">Siparişe Özel Müşteri Notu</h2>
              <div className="rounded-md bg-[var(--panel-strong)] p-3">
                <div className="text-sm">{customerNote || "-"}</div>
              </div>
            </div>

            <form action={updateSellerNoteFromForm.bind(null, order.id)} className="print:hidden">
              <label className="block">
                <span className="text-sm font-medium">Siparişe Özel Satıcı Notu</span>
                <textarea
                  className="mt-2 min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3 text-sm outline-none focus:border-[var(--primary)]"
                  name="note"
                  defaultValue={order.sellerPrivateNote ?? ""}
                  placeholder="Hazırlama, irsaliye veya fatura süreci için not girin."
                />
              </label>
              <Button className="mt-2" type="submit" variant="secondary">
                Notu Kaydet
              </Button>
            </form>

            {order.sellerPrivateNote ? (
              <div className="hidden rounded-md border border-[var(--border)] p-3 print:block">
                <div className="text-xs font-medium uppercase">Satıcı Notu</div>
                <div className="mt-1 text-sm">{order.sellerPrivateNote}</div>
              </div>
            ) : null}
          </CardBody>
        </Card>

        <Card className="order-print-card">
          <CardHeader className="order-print-header">
            <h2 className="text-base font-semibold">Sipariş Kalemleri</h2>
          </CardHeader>
          <CardBody className="order-print-body">
            <div className="order-print-items overflow-x-auto rounded-md border border-[var(--border)]">
              <div className="order-print-item-row order-print-item-header grid min-w-[900px] grid-cols-[56px_150px_minmax(260px,1fr)_110px_130px_130px] gap-3 bg-[var(--panel-strong)] px-3 py-2 text-xs font-medium uppercase text-[var(--muted)]">
                <div>Görsel</div>
                <div>Kod</div>
                <div>Ürün</div>
                <div>Miktar</div>
                <div>Birim Fiyat</div>
                <div className="text-right">Net Tutar</div>
              </div>
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="order-print-item-row grid min-w-[900px] grid-cols-[56px_150px_minmax(260px,1fr)_110px_130px_130px] gap-3 border-t border-[var(--border)] px-3 py-3 text-sm"
                >
                  <ProductImageLink imageUrl={item.imageUrl} productUrl={item.productUrl} productName={item.productName} />
                  <div className="flex min-w-0 items-center gap-2">
                    <ProductStoreLink productUrl={item.productUrl} productName={item.productName} className="font-medium">
                      {item.productCode ?? item.barcode ?? "-"}
                    </ProductStoreLink>
                    <CopyButton value={item.productCode ?? item.barcode} label="Malzeme Kodu" />
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <ProductStoreLink productUrl={item.productUrl} productName={item.productName}>
                      {item.productName}
                    </ProductStoreLink>
                    <CopyButton value={item.productName} label="Malzeme Adı" />
                  </div>
                  <div>{formatItemQuantity({ quantity: item.quantity, rawPayload: item.rawPayload })}</div>
                  <div>{formatMoney(Number(item.unitPrice))}</div>
                  <div className="text-right font-semibold">{formatMoney(Number(item.invoiceAmount))}</div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card className="order-print-card">
          <CardBody className="order-print-body">
            <div className="order-print-totals grid gap-3 md:grid-cols-4">
              <Total label="Ara Toplam" value={Number(order.totals?.subtotal ?? 0)} />
              <Total label="İndirim" value={Number(order.totals?.discountTotal ?? 0) + Number(order.totals?.marketplaceDiscount ?? 0)} />
              <Total label="KDV" value={Number(order.totals?.vatTotal ?? 0)} />
              <Total label="Genel Toplam" value={Number(order.totals?.grandTotal ?? 0)} strong />
            </div>
          </CardBody>
        </Card>
      </div>
      <OrderEdgeNavigation previous={navigation.previous} next={navigation.next} returnTo={backHref} />
    </AppShell>
  );
}

function safeReturnHref(value?: string) {
  if (!value) return "/#gecmis-siparisler";
  if (!value.startsWith("/") || value.startsWith("//")) return "/#gecmis-siparisler";
  return value;
}

function splitCsv(value: string | null) {
  return value?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
}

function listParamsFromReturnHref(returnHref: string) {
  const url = new URL(returnHref, "http://local.test");
  const params = url.searchParams;

  return {
    query: params.get("q") ?? undefined,
    dateFrom: params.get("dateFrom") ?? undefined,
    dateTo: params.get("dateTo") ?? undefined,
    platforms: splitCsv(params.get("platforms")),
    uploadIds: splitCsv(params.get("uploadIds")),
    recent: params.get("recent") === "1",
    erpTransferStatus: normalizeErpStatus(params.get("erpStatus")),
    sortBy: normalizeSortBy(params.get("sortBy")),
    sortDir: normalizeSortDir(params.get("sortDir"))
  };
}

function normalizeSortBy(value: string | null): "orderNumber" | "orderDate" | "uploadedAt" {
  return value === "orderNumber" || value === "orderDate" || value === "uploadedAt" ? value : "uploadedAt";
}

function normalizeSortDir(value: string | null): "asc" | "desc" {
  return value === "asc" || value === "desc" ? value : "desc";
}

function normalizeErpStatus(value: string | null): "pending" | "transferred" | "all" {
  return value === "pending" || value === "transferred" ? value : "all";
}

type NavigationOrder = {
  id: string;
  orderNumber: string;
  marketplace: {
    name: string;
  };
} | null;

function detailHref(orderId: string, returnTo: string) {
  return `/siparisler/${orderId}?returnTo=${encodeURIComponent(returnTo)}`;
}

function OrderEdgeNavigation({ previous, next, returnTo }: { previous: NavigationOrder; next: NavigationOrder; returnTo: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-between gap-3 px-4 print:hidden">
      <div className="pointer-events-auto">
        {previous ? (
          <Button asChild variant="secondary" className="h-auto min-h-10 flex-col items-start px-4 py-2 shadow-lg">
            <Link href={detailHref(previous.id, returnTo)}>
              <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
                <ChevronLeft size={14} />
                Önceki Sipariş
              </span>
              <span className="text-xs text-[var(--muted)]">{previous.marketplace.name}</span>
              <span>{previous.orderNumber}</span>
            </Link>
          </Button>
        ) : null}
      </div>
      <div className="pointer-events-auto">
        {next ? (
          <Button asChild variant="secondary" className="h-auto min-h-10 flex-col items-end px-4 py-2 shadow-lg">
            <Link href={detailHref(next.id, returnTo)}>
              <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
                Sonraki Sipariş
                <ChevronRight size={14} />
              </span>
              <span className="text-xs text-[var(--muted)]">{next.marketplace.name}</span>
              <span>{next.orderNumber}</span>
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Info({ label, value, copyable, important, className }: { label: string; value?: string | null; copyable?: boolean; important?: boolean; className?: string }) {
  return (
    <div className={`order-print-info rounded-md bg-[var(--panel-strong)] p-3 ${className ?? ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium uppercase text-[var(--muted)]">{label}</div>
        {copyable ? <CopyButton value={value} label={label} /> : null}
      </div>
      <div className={important ? "mt-1 break-words text-lg font-semibold" : "mt-1 break-words text-sm"}>{value || "-"}</div>
    </div>
  );
}

function Total({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="order-print-info rounded-md bg-[var(--panel-strong)] p-3">
      <div className="text-xs font-medium uppercase text-[var(--muted)]">{label}</div>
      <div className={strong ? "mt-1 text-lg font-semibold" : "mt-1 text-base font-medium"}>{formatMoney(value)}</div>
    </div>
  );
}
