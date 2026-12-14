import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { getLatestParsedUploadId, getMarketplaceFilterOptions, searchOrders } from "@/lib/orders/repository";
import { formatDate, formatMoney } from "@/lib/utils";
import { OrderHistoryList } from "./order-history-list";
import { OrderHistoryPanel } from "./order-history-panel";

type OrderHistoryProps = {
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  platforms?: string;
  erpStatus?: string;
  uploadIds?: string;
  recent?: boolean;
  sortBy?: string;
  sortDir?: string;
  page?: number;
};

function splitCsv(value?: string) {
  return value?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
}

function normalizeSortBy(value?: string): "orderNumber" | "orderDate" | "uploadedAt" {
  return value === "orderNumber" || value === "orderDate" || value === "uploadedAt" ? value : "uploadedAt";
}

function normalizeSortDir(value?: string): "asc" | "desc" {
  return value === "asc" || value === "desc" ? value : "desc";
}

function normalizeErpStatus(value?: string): "pending" | "transferred" | "all" {
  return value === "pending" || value === "transferred" ? value : "all";
}

function pageHref(params: { q?: string; dateFrom?: string; dateTo?: string; platforms?: string; erpStatus?: string; uploadIds?: string; recent?: boolean; sortBy?: string; sortDir?: string; page: number }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.dateFrom) search.set("dateFrom", params.dateFrom);
  if (params.dateTo) search.set("dateTo", params.dateTo);
  if (params.platforms) search.set("platforms", params.platforms);
  if (params.erpStatus && params.erpStatus !== "all") search.set("erpStatus", params.erpStatus);
  if (params.uploadIds) search.set("uploadIds", params.uploadIds);
  if (params.recent) search.set("recent", "1");
  if (params.sortBy) search.set("sortBy", params.sortBy);
  if (params.sortDir) search.set("sortDir", params.sortDir);
  search.set("page", String(params.page));
  return `/?${search.toString()}#gecmis-siparisler`;
}

function paginationHref(params: Omit<Parameters<typeof pageHref>[0], "page">, page: number) {
  return pageHref({ ...params, page });
}

function PageButton({ href, disabled, children }: { href: string; disabled: boolean; children: ReactNode }) {
  if (disabled) {
    return (
      <Button type="button" variant="secondary" disabled>
        {children}
      </Button>
    );
  }

  return (
    <Button asChild variant="secondary">
      <Link href={href}>{children}</Link>
    </Button>
  );
}

export async function OrderHistory({ query, dateFrom, dateTo, platforms, erpStatus, uploadIds, recent, sortBy, sortDir, page = 1 }: OrderHistoryProps) {
  const latestUploadId = await getLatestParsedUploadId();
  const marketplaceOptions = await getMarketplaceFilterOptions();
  const normalizedQuery = query?.trim();
  const effectiveQuery = normalizedQuery && normalizedQuery.length >= 3 ? normalizedQuery : undefined;
  const activeErpStatus = normalizeErpStatus(erpStatus);
  const hasActiveFilters = Boolean(effectiveQuery || dateFrom || dateTo || platforms || uploadIds || recent || activeErpStatus !== "all");
  const hasAdvancedFilters = Boolean(dateFrom || dateTo || platforms || uploadIds || recent || sortBy || sortDir || activeErpStatus !== "all");
  const activeUploadIds = splitCsv(uploadIds);
  const activePlatforms = splitCsv(platforms);
  const activeSortBy = normalizeSortBy(sortBy);
  const activeSortDir = normalizeSortDir(sortDir);
  const latestFilterIds = activeUploadIds.length ? activeUploadIds : latestUploadId ? [latestUploadId] : [];
  const result = await searchOrders({
    query: effectiveQuery,
    dateFrom,
    dateTo,
    platforms: activePlatforms,
    erpTransferStatus: activeErpStatus,
    uploadIds: recent ? latestFilterIds : activeUploadIds,
    includeUnreviewed: recent,
    sortBy: activeSortBy,
    sortDir: activeSortDir,
    page,
    pageSize: 100
  });
  const rows = result.orders.map((order) => ({
    id: order.id,
    reviewedAt: order.reviewedAt?.toISOString() ?? null,
    marketplaceName: order.marketplace.name,
    orderNumber: order.orderNumber,
    orderDate: formatDate(order.orderDate),
    uploadedAt: formatDate(order.createdAt),
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    erpTransferredAt: order.erpTransferredAt?.toISOString() ?? null,
    productSummary: order.items.length === 1 ? "Tek satırlık sipariş" : `${order.items.length} satır sipariş`,
    hasMoreProducts: false,
    grandTotal: formatMoney(Number(order.totals?.grandTotal ?? 0))
  }));
  const marketplaceGroups = [
    { key: "MARKETPLACE", title: "Pazaryerleri", options: marketplaceOptions.filter((marketplace) => marketplace.group === "MARKETPLACE") },
    { key: "ECOMMERCE", title: "E-ticaret Platformları", options: marketplaceOptions.filter((marketplace) => marketplace.group === "ECOMMERCE") }
  ];
  const paginationParams = { q: effectiveQuery, dateFrom, dateTo, platforms, erpStatus: activeErpStatus, uploadIds, recent, sortBy: activeSortBy, sortDir: activeSortDir };

  return (
    <OrderHistoryPanel
      initialQuery={query}
      defaultOpen={hasAdvancedFilters}
      filters={
      <form className="space-y-3">
        {effectiveQuery ? <input name="q" type="hidden" value={effectiveQuery} /> : null}
        {uploadIds ? <input name="uploadIds" type="hidden" value={uploadIds} /> : null}
        {recent ? <input name="recent" type="hidden" value="1" /> : null}
        <div className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <label className="block">
            <span className="text-xs font-medium uppercase text-[var(--muted)]">Başlangıç Tarihi</span>
            <input
              className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              name="dateFrom"
              type="date"
              defaultValue={dateFrom}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium uppercase text-[var(--muted)]">Bitiş Tarihi</span>
            <input
              className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              name="dateTo"
              type="date"
              defaultValue={dateTo}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium uppercase text-[var(--muted)]">ERP Aktarım Durumu</span>
            <select
              className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              name="erpStatus"
              defaultValue={activeErpStatus}
            >
              <option value="all">Tümü</option>
              <option value="pending">Aktarılmadı</option>
              <option value="transferred">Aktarıldı</option>
            </select>
          </label>
          <Button type="submit" variant="secondary">
            Filtrele
          </Button>
        </div>
        <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label className="block">
            <span className="text-xs font-medium uppercase text-[var(--muted)]">Sırala</span>
            <select
              className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              name="sortBy"
              defaultValue={activeSortBy}
            >
              <option value="uploadedAt">Yüklenme Tarihi</option>
              <option value="orderDate">Sipariş Tarihi</option>
              <option value="orderNumber">Sipariş Numarası</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium uppercase text-[var(--muted)]">Sıralama Yönü</span>
            <select
              className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              name="sortDir"
              defaultValue={activeSortDir}
            >
              <option value="desc">Yeni → Eski / Z → A</option>
              <option value="asc">Eski → Yeni / A → Z</option>
            </select>
          </label>
          <Button type="submit" variant="secondary">
            Sırala
          </Button>
        </div>
        <fieldset className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
          <legend className="px-1 text-xs font-medium uppercase text-[var(--muted)]">Platform</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {marketplaceGroups.map((group) => (
              <div key={group.key}>
                <div className="mb-2 text-xs font-medium uppercase text-[var(--muted)]">{group.title}</div>
                <div className="flex flex-wrap gap-3">
                  {group.options.map((marketplace) => (
                    <label key={marketplace.code} className="flex items-center gap-2 text-sm">
                      <input
                        className="h-4 w-4 accent-[var(--primary)]"
                        name="platforms"
                        type="checkbox"
                        value={marketplace.code}
                        defaultChecked={!activePlatforms.length || activePlatforms.includes(marketplace.code)}
                      />
                      {marketplace.name}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-[var(--muted)]">Hiç seçim yapılmazsa tüm platformlar gösterilir.</div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          {!recent && latestUploadId ? (
            <Button asChild variant="secondary">
              <Link href={`/?recent=1&uploadIds=${encodeURIComponent(latestUploadId)}&sortBy=uploadedAt&sortDir=desc#gecmis-siparisler`}>İçeri en son aktarılanları göster</Link>
            </Button>
          ) : null}
          {hasActiveFilters ? (
            <Button asChild variant="secondary">
              <Link href="/#gecmis-siparisler">Filtreleri temizle</Link>
            </Button>
          ) : null}
        </div>
      </form>
      }
    >
      <div className="mt-4">
        {rows.length ? (
          <div className="space-y-4">
            <div className="text-sm text-[var(--muted)]">
              {result.total} sipariş bulundu. Sayfa {result.page} / {result.pageCount}
            </div>
            <OrderHistoryList orders={rows} />
            {result.pageCount > 1 ? (
              <div className="flex flex-wrap justify-end gap-2">
                <PageButton href={paginationHref(paginationParams, 1)} disabled={result.page <= 1}>
                  İlk
                </PageButton>
                <PageButton href={paginationHref(paginationParams, Math.max(result.page - 10, 1))} disabled={result.page <= 1}>
                  -10
                </PageButton>
                <PageButton href={paginationHref(paginationParams, Math.max(result.page - 1, 1))} disabled={result.page <= 1}>
                  Önceki
                </PageButton>
                <PageButton href={paginationHref(paginationParams, Math.min(result.page + 1, result.pageCount))} disabled={result.page >= result.pageCount}>
                  Sonraki
                </PageButton>
                <PageButton href={paginationHref(paginationParams, Math.min(result.page + 10, result.pageCount))} disabled={result.page >= result.pageCount}>
                  +10
                </PageButton>
                <PageButton href={paginationHref(paginationParams, result.pageCount)} disabled={result.page >= result.pageCount}>
                  Son
                </PageButton>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-6 text-center text-sm text-[var(--muted)]">
            Henüz kayıtlı sipariş yok.
          </div>
        )}
      </div>
    </OrderHistoryPanel>
  );
}
