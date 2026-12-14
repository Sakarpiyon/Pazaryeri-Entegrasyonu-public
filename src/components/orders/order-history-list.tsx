"use client";

import { CheckCircle2, Send, Trash2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteOrdersByIds, markOrderManuallyTransferredToErp, markOrderNotTransferredToErp } from "@/lib/actions/order-actions";
import { OrderRowActions } from "./order-row-actions";

export type OrderHistoryRow = {
  id: string;
  reviewedAt: string | null;
  marketplaceName: string;
  orderNumber: string;
  orderDate: string;
  uploadedAt: string;
  customerName: string;
  customerEmail: string | null;
  erpTransferredAt: string | null;
  productSummary: string;
  hasMoreProducts: boolean;
  grandTotal: string;
};

export function OrderHistoryList({ orders }: { orders: OrderHistoryRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [selected, setSelected] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [pendingErpTransfer, setPendingErpTransfer] = useState<{ orderId: string; nextTransferred: boolean }>();
  const [erpTransferOverrides, setErpTransferOverrides] = useState<Record<string, boolean>>({});
  const [isPending, startTransition] = useTransition();

  const orderIds = useMemo(() => orders.map((order) => order.id), [orders]);
  const selectedCount = selected.length;
  const allSelected = orderIds.length > 0 && orderIds.every((orderId) => selected.includes(orderId));
  const partiallySelected = selectedCount > 0 && !allSelected;
  const returnTo = `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}#gecmis-siparisler`;
  const modalTitle = pendingIds.length === 1 ? "Siparişi sil" : "Seçili siparişleri sil";
  const modalDescription = useMemo(() => {
    if (pendingIds.length === 1) {
      const order = orders.find((item) => item.id === pendingIds[0]);
      return order ? `${order.orderNumber} numaralı sipariş kalıcı olarak silinecek.` : "Sipariş kalıcı olarak silinecek.";
    }
    return `${pendingIds.length} sipariş kalıcı olarak silinecek.`;
  }, [orders, pendingIds]);
  const erpTransferOrder = pendingErpTransfer ? orders.find((order) => order.id === pendingErpTransfer.orderId) : undefined;

  function toggleOrder(orderId: string) {
    setSelected((current) => (current.includes(orderId) ? current.filter((id) => id !== orderId) : [...current, orderId]));
  }

  function toggleAllOrders() {
    setSelected((current) => {
      if (orderIds.every((orderId) => current.includes(orderId))) {
        return current.filter((id) => !orderIds.includes(id));
      }

      return Array.from(new Set([...current, ...orderIds]));
    });
  }

  function confirmDelete() {
    startTransition(async () => {
      await deleteOrdersByIds(pendingIds);
      setSelected((current) => current.filter((id) => !pendingIds.includes(id)));
      setPendingIds([]);
      router.refresh();
    });
  }

  function confirmManualErpTransfer() {
    if (!pendingErpTransfer) return;
    const { orderId, nextTransferred } = pendingErpTransfer;

    startTransition(async () => {
      const result = nextTransferred ? await markOrderManuallyTransferredToErp(orderId) : await markOrderNotTransferredToErp(orderId);
      if (result.ok) {
        setErpTransferOverrides((current) => ({ ...current, [orderId]: nextTransferred }));
      }
      setPendingErpTransfer(undefined);
    });
  }

  function openOrder(orderId: string) {
    router.push(`/siparisler/${orderId}?returnTo=${encodeURIComponent(returnTo)}`);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <input
            ref={(input) => {
              if (input) input.indeterminate = partiallySelected;
            }}
            className="h-4 w-4 accent-[var(--primary)]"
            type="checkbox"
            checked={allSelected}
            onChange={toggleAllOrders}
          />
          <span>Tümünü seç</span>
          <span className="text-xs">{selectedCount ? `${selectedCount} sipariş seçildi` : "Silmek için sipariş seçebilirsiniz."}</span>
        </label>
        <Button type="button" variant="danger" disabled={!selectedCount} onClick={() => setPendingIds(selected)}>
          <Trash2 size={16} />
          Seçili Siparişleri Sil
        </Button>
      </div>

      <div className="space-y-3">
        {orders.map((order) => (
          (() => {
            const isErpTransferred = erpTransferOverrides[order.id] ?? Boolean(order.erpTransferredAt);

            return (
          <article
            key={order.id}
            role="link"
            tabIndex={0}
            title={`${order.orderNumber} siparişini önizle`}
            onClick={() => openOrder(order.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openOrder(order.id);
              }
            }}
            className={
              order.reviewedAt
                ? "grid cursor-pointer gap-3 rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-4 transition hover:border-[var(--primary)] lg:grid-cols-[24px_minmax(76px,90px)_minmax(105px,125px)_minmax(105px,125px)_minmax(115px,135px)_minmax(100px,0.65fr)_minmax(88px,104px)_230px] lg:items-center"
                : "grid cursor-pointer gap-3 rounded-md border border-[color-mix(in_srgb,var(--primary)_55%,var(--border))] bg-[color-mix(in_srgb,var(--primary)_12%,var(--panel-strong))] p-4 ring-1 ring-[color-mix(in_srgb,var(--primary)_35%,transparent)] transition hover:border-[var(--primary)] lg:grid-cols-[24px_minmax(76px,90px)_minmax(105px,125px)_minmax(105px,125px)_minmax(115px,135px)_minmax(100px,0.65fr)_minmax(88px,104px)_230px] lg:items-center"
            }
          >
            <label className="flex items-center" title="Silmek için seç" onClick={(event) => event.stopPropagation()}>
              <input
                className="h-4 w-4 accent-[var(--primary)]"
                type="checkbox"
                checked={selected.includes(order.id)}
                onChange={() => toggleOrder(order.id)}
              />
            </label>
            <div>
              <div className="text-xs font-medium uppercase text-[var(--muted)]">Platform</div>
              <div className="mt-1 text-sm font-medium">{order.marketplaceName}</div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase text-[var(--muted)]">Sipariş No</div>
              <div className="mt-1 text-sm font-semibold">{order.orderNumber}</div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase text-[var(--muted)]">Tarih</div>
              <div className="mt-1 text-sm">{order.orderDate}</div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase text-[var(--muted)]">Yüklenme</div>
              <div className="mt-1 text-sm">{order.uploadedAt}</div>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium uppercase text-[var(--muted)]">Müşteri ve Ürünler</div>
              <div className="mt-1 truncate text-sm font-medium">{order.customerName}</div>
              <div className="mt-1 truncate text-xs text-[var(--muted)]">
                {order.productSummary}
                {order.hasMoreProducts ? " ..." : ""}
              </div>
            </div>
            <div className="min-w-0 justify-self-start lg:text-left">
              <div className="text-xs font-medium uppercase text-[var(--muted)]">Toplam</div>
              <div className="mt-1 text-sm font-semibold">{order.grandTotal}</div>
            </div>
            <div className="flex flex-wrap items-center justify-start gap-1.5 lg:justify-end lg:pl-3" onClick={(event) => event.stopPropagation()}>
              <OrderRowActions orderId={order.id} orderNumber={order.orderNumber} customerEmail={order.customerEmail} returnTo={returnTo} />
              {isErpTransferred ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="h-7 border border-[color-mix(in_srgb,#22c55e_55%,var(--border))] bg-white px-2 text-xs font-medium text-[#15803d] hover:bg-white"
                  onClick={() => setPendingErpTransfer({ orderId: order.id, nextTransferred: false })}
                >
                  <CheckCircle2 size={14} />
                  ERP Aktarıldı
                </Button>
              ) : (
                <Button
                  type="button"
                  className="h-7 bg-[#2563eb] px-2.5 text-white hover:bg-[#1d4ed8]"
                  onClick={() => setPendingErpTransfer({ orderId: order.id, nextTransferred: true })}
                >
                  <Send size={14} />
                  {"ERP'ye Gönder"}
                </Button>
              )}
              <Button type="button" variant="danger" className="h-7 px-2.5" onClick={() => setPendingIds([order.id])}>
                Sil
              </Button>
            </div>
          </article>
            );
          })()
        ))}
      </div>

      {pendingIds.length ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">{modalTitle}</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">{modalDescription}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isPending} onClick={() => setPendingIds([])}>
                Vazgeç
              </Button>
              <Button type="button" variant="danger" disabled={isPending} onClick={confirmDelete}>
                Sil
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingErpTransfer ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">{pendingErpTransfer.nextTransferred ? "ERP aktarım onayı" : "ERP aktarım durumunu geri al"}</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {pendingErpTransfer.nextTransferred
                ? erpTransferOrder
                  ? `${erpTransferOrder.orderNumber} numaralı siparişin ERP uygulamasına gönderim işleminin elle yapıldığını onaylıyor musunuz?`
                  : "Bu siparişin ERP uygulamasına gönderim işleminin elle yapıldığını onaylıyor musunuz?"
                : erpTransferOrder
                  ? `${erpTransferOrder.orderNumber} numaralı sipariş tekrar ERP uygulamasına aktarılmamış olarak işaretlenecek. Onaylıyor musunuz?`
                  : "Bu sipariş tekrar ERP uygulamasına aktarılmamış olarak işaretlenecek. Onaylıyor musunuz?"}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isPending} onClick={() => setPendingErpTransfer(undefined)}>
                Vazgeç
              </Button>
              <Button type="button" disabled={isPending} onClick={confirmManualErpTransfer}>
                Onayla
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
