"use client";

import { FileSpreadsheet, Plus, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { analyzeCatalogUpload, cancelCatalogImport, deleteCatalogProductsByIds, importCatalogProducts } from "@/lib/actions/catalog-actions";
import { deleteCatalogProductsByFilter } from "@/lib/actions/catalog-delete-actions";
import { type MarketplaceGroup } from "@/lib/marketplaces";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export type CatalogProductRow = {
  id: string;
  platformCode: string;
  platformName: string;
  productCode: string;
  barcode: string | null;
  name: string;
  salesUrl: string | null;
  imageUrl: string | null;
  listPrice: string;
  vatRate: string;
};

type CatalogPlatformOption = {
  code: string;
  name: string;
  group: MarketplaceGroup;
};

type CatalogPanelProps = {
  products: CatalogProductRow[];
  totalCount: number;
  page: number;
  pageCount: number;
  pageSize: number;
  initialQuery?: string;
  activePlatforms: string[];
  sortBy: "platformCode" | "platformName";
  sortDir: "asc" | "desc";
  platformOptions: CatalogPlatformOption[];
};

type CatalogUploadProgress = {
  phase: "analyzing" | "importing";
  total?: number;
  progress: number;
  importToken?: string;
  cancelRequested?: boolean;
};

type DeleteSelectionMode = "page" | "filter";

let productPreviewWindow: Window | null = null;

function isAbsoluteUrl(value?: string | null) {
  return Boolean(value && /^https?:\/\//i.test(value));
}

function normalizeProductUrl(value?: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.hostname.endsWith("trendyol.com") && !url.pathname.startsWith("/pd/")) {
      url.pathname = `/pd${url.pathname}`;
      return url.toString();
    }

    return url.toString();
  } catch {
    return value;
  }
}

function openMinimalProductWindow(url: string) {
  const width = Math.min(1180, window.screen.availWidth - 80);
  const height = Math.min(820, window.screen.availHeight - 80);
  const left = Math.max(0, Math.round((window.screen.availWidth - width) / 2));
  const top = Math.max(0, Math.round((window.screen.availHeight - height) / 2));
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    "popup=yes",
    "toolbar=no",
    "menubar=no",
    "location=no",
    "status=no",
    "scrollbars=yes",
    "resizable=yes"
  ].join(",");

  if (productPreviewWindow && !productPreviewWindow.closed) {
    productPreviewWindow.location.href = url;
    productPreviewWindow.focus();
    return;
  }

  productPreviewWindow = window.open(url, "pazaryeri-urun-onizleme", features);
  productPreviewWindow?.focus();
}

function getSearchHref(params: URLSearchParams, pathname: string, query: string) {
  const nextParams = new URLSearchParams(params.toString());
  nextParams.delete("page");

  if (query.length >= 3) {
    nextParams.set("q", query);
  } else {
    nextParams.delete("q");
  }

  return nextParams.toString() ? `${pathname}?${nextParams.toString()}` : pathname;
}

function getPageHref(params: URLSearchParams, pathname: string, page: number) {
  const nextParams = new URLSearchParams(params.toString());
  if (page <= 1) {
    nextParams.delete("page");
  } else {
    nextParams.set("page", String(page));
  }

  return nextParams.toString() ? `${pathname}?${nextParams.toString()}` : pathname;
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

export function CatalogPanel({
  products,
  totalCount,
  page,
  pageCount,
  pageSize,
  initialQuery = "",
  activePlatforms,
  sortBy,
  sortDir,
  platformOptions
}: CatalogPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(Boolean(activePlatforms.length || sortBy !== "platformCode" || sortDir !== "asc"));
  const [query, setQuery] = useState(initialQuery);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [message, setMessage] = useState<string>();
  const [warnings, setWarnings] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<CatalogUploadProgress | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState<DeleteSelectionMode | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ mode: DeleteSelectionMode; ids: string[] } | null>(null);
  const [analysis, setAnalysis] = useState<{
    platformName: string;
    productCount: number;
    existingCount: number;
    importToken: string;
    warnings: string[];
  } | null>(null);

  const scopedDeleteModalTitle = pendingDelete?.mode === "filter" ? "Filtreye Uyan Ürünleri Sil" : pendingDelete?.ids.length === 1 ? "Ürünü Sil" : "Seçili Ürünleri Sil";
  const scopedDeleteModalDescription = useMemo(() => {
    if (!pendingDelete) return "";
    if (pendingDelete.mode === "filter") {
      return `Filtreye uyan ${totalCount.toLocaleString("tr-TR")} ürün silinecektir. Bu işlem geri alınamaz.`;
    }
    if (pendingDelete.ids.length === 1) {
      const product = products.find((item) => item.id === pendingDelete.ids[0]);
      return product ? `${product.productCode} kodlu ürün katalogdan kalıcı olarak silinecektir. Bu işlem geri alınamaz.` : "Ürün katalogdan kalıcı olarak silinecektir. Bu işlem geri alınamaz.";
    }

    return `Seçili ${pendingDelete.ids.length.toLocaleString("tr-TR")} ürün silinecektir. Bu işlem geri alınamaz.`;
  }, [pendingDelete, products, totalCount]);
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const productIds = useMemo(() => products.map((product) => product.id), [products]);
  const selectedCount = selected.length;
  const uploadProgressPhase = uploadProgress?.phase;
  const allSelected = selectionMode === "page" && productIds.length > 0 && productIds.every((productId) => selected.includes(productId));
  const partiallySelected = selectionMode === "page" && selectedCount > 0 && !allSelected;
  const filterSelectionActive = selectionMode === "filter";
  const effectiveQuery = initialQuery.trim().length >= 3 ? initialQuery.trim() : undefined;
  const deleteSelectedCount = filterSelectionActive ? totalCount : selectedCount;
  const pendingDeleteIds = useMemo(() => pendingDelete?.ids ?? [], [pendingDelete]);
  const firstVisibleProduct = totalCount ? (page - 1) * pageSize + 1 : 0;
  const lastVisibleProduct = Math.min(page * pageSize, totalCount);
  const deleteModalTitle = pendingDeleteIds.length === 1 ? "Ürünü sil" : "Seçili ürünleri sil";
  const deleteModalDescription = useMemo(() => {
    if (pendingDeleteIds.length === 1) {
      const product = products.find((item) => item.id === pendingDeleteIds[0]);
      return product ? `${product.productCode} kodlu ürün katalogdan kalıcı olarak silinecek.` : "Ürün katalogdan kalıcı olarak silinecek.";
    }

    return `${pendingDeleteIds.length} ürün katalogdan kalıcı olarak silinecek.`;
  }, [pendingDeleteIds, products]);
  void deleteModalTitle;
  void deleteModalDescription;

  useEffect(() => {
    if (selectionMode === "filter") {
      setSelected(productIds);
      return;
    }
    setSelected((current) => current.filter((id) => productIds.includes(id)));
  }, [productIds, selectionMode]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(undefined), 6500);
    return () => window.clearTimeout(timeout);
  }, [message]);

  useEffect(() => {
    if (!uploadProgressPhase) return;

    const interval = window.setInterval(() => {
      setUploadProgress((current) => {
        if (!current) return current;
        const ceiling = current.phase === "analyzing" ? 88 : 94;
        if (current.progress >= ceiling) return current;
        const step = current.phase === "analyzing" ? 4 : current.total && current.total > 10000 ? 1.4 : 2.4;
        return { ...current, progress: Math.min(ceiling, current.progress + step) };
      });
    }, 450);

    return () => window.clearInterval(interval);
  }, [uploadProgressPhase]);

  useEffect(() => {
    const normalizedQuery = query.trim();
    const timeout = window.setTimeout(() => {
      const currentQuery = searchParams.get("q") ?? "";

      if (normalizedQuery.length > 0 && normalizedQuery.length < 3) {
        if (!currentQuery) return;
      } else if (normalizedQuery === currentQuery) {
        return;
      }

      startTransition(() => {
        router.replace(getSearchHref(searchParams, pathname, normalizedQuery), { scroll: false });
      });
    }, 450);

    return () => window.clearTimeout(timeout);
  }, [pathname, query, router, searchParams]);

  const description = useMemo(() => {
    if (query.trim().length > 0 && query.trim().length < 3) {
      return "Akıllı arama 3 karakterden sonra ürünleri getirir.";
    }

    return "Ürün kodu, ürün adı/açıklaması, barkod veya URL bilgisiyle arama yapılır.";
  }, [query]);

  const platformGroups = [
    { key: "MARKETPLACE", title: "Pazaryerleri", options: platformOptions.filter((marketplace) => marketplace.group === "MARKETPLACE") },
    { key: "ECOMMERCE", title: "E-ticaret Platformları", options: platformOptions.filter((marketplace) => marketplace.group === "ECOMMERCE") }
  ];

  function openProduct(product: CatalogProductRow) {
    const productUrl = normalizeProductUrl(product.salesUrl);
    if (!productUrl || !isAbsoluteUrl(productUrl)) {
      setMessage(productUrl ? `Bu ürün için tam web adresi yok: ${productUrl}` : "Bu ürün için URL bilgisi bulunmuyor.");
      return;
    }

    openMinimalProductWindow(productUrl);
  }

  function toggleProduct(productId: string) {
    setSelectionMode("page");
    setSelected((current) => (current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]));
  }

  function toggleAllProducts() {
    setSelectionMode("page");
    setSelected((current) => {
      if (productIds.every((productId) => current.includes(productId))) {
        setSelectionMode(null);
        return current.filter((id) => !productIds.includes(id));
      }

      return Array.from(new Set([...current, ...productIds]));
    });
  }

  function selectFilteredProducts() {
    setSelectionMode("filter");
    setSelected(productIds);
  }

  function clearSelection() {
    setSelectionMode(null);
    setSelected([]);
  }

  function setPendingDeleteIds(ids: string[]) {
    setPendingDelete({ mode: "page", ids });
  }

  function confirmDeleteProducts() {
    startTransition(async () => {
      if (!pendingDelete) return;
      const result =
        pendingDelete.mode === "filter"
          ? await deleteCatalogProductsByFilter({ query: effectiveQuery, platforms: activePlatforms })
          : await deleteCatalogProductsByIds(pendingDelete.ids);
      setMessage(result.message);
      setSelected((current) => (pendingDelete.mode === "filter" ? [] : current.filter((id) => !pendingDelete.ids.includes(id))));
      setSelectionMode(null);
      setPendingDelete(null);
      router.refresh();
    });
  }

  function submit(files: File[]) {
    const excelFiles = files.filter((file) => file.size > 0);
    if (!excelFiles.length) {
      setMessage("Excel dosyası bulunamadı.");
      return;
    }

    const unsupportedFile = excelFiles.find((file) => !/\.(xlsx|xls)$/i.test(file.name));
    if (unsupportedFile) {
      setMessage("Desteklenmeyen dosya tipi. Lütfen .xlsx veya .xls uzantılı katalog dosyası seçin.");
      return;
    }

    const formData = new FormData();
    excelFiles.forEach((file) => formData.append("files", file));
    setUploadProgress({ phase: "analyzing", progress: 8 });
    setWarnings([]);
    setMessage(undefined);
    startTransition(async () => {
      try {
        const result = await analyzeCatalogUpload(formData);
        if (!result.ok) {
          setMessage(result.message);
          setWarnings(result.warnings ?? []);
          return;
        }
        setPendingFiles(excelFiles);
        setAnalysis({
          platformName: result.platformName,
          productCount: result.productCount,
          existingCount: result.existingCount,
          importToken: result.importToken ?? "",
          warnings: result.warnings ?? []
        });
      } finally {
        setUploadProgress(null);
      }
    });
  }

  function confirmImport(duplicateMode: "skip" | "overwrite") {
    if (!pendingFiles.length) return;
    const productCount = analysis?.productCount;
    const importToken = analysis?.importToken;
    const formData = new FormData();
    pendingFiles.forEach((file) => formData.append("files", file));
    formData.set("duplicateMode", duplicateMode);
    if (importToken) formData.set("importToken", importToken);

    setUploadProgress({ phase: "importing", total: productCount, progress: 5, importToken });
    setWarnings([]);
    setMessage(undefined);
    setAnalysis(null);
    startTransition(async () => {
      try {
        const result = await importCatalogProducts(formData);
        setUploadProgress((current) => (current && result.ok ? { ...current, progress: 100 } : current));
        setMessage(result.message);
        setWarnings(result.warnings ?? []);
        setPendingFiles([]);
        if (result.ok && "marketplace" in result && result.marketplace) {
          router.replace(`/katalog?platforms=${result.marketplace}`);
        } else {
          router.refresh();
        }
      } finally {
        window.setTimeout(() => setUploadProgress(null), 350);
      }
    });
  }

  function requestImportCancel(importToken?: string) {
    if (!importToken) return;

    setUploadProgress((current) => (current ? { ...current, cancelRequested: true } : current));
    startTransition(async () => {
      const result = await cancelCatalogImport(importToken);
      if (!result.ok) setMessage(result.message);
    });
  }

  return (
    <div className="space-y-4">
      <Card
        onDragEnter={(event) => {
          event.preventDefault();
          setUploadOpen(true);
        }}
        onDragOver={(event) => event.preventDefault()}
      >
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <button
              className="min-w-0 flex-1 text-left"
              type="button"
              onClick={() => setUploadOpen((current) => !current)}
              aria-expanded={uploadOpen}
              aria-controls="katalog-yukleme-paneli"
            >
              <h2 className="text-base font-semibold">Katalog Dosyası Yükle</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">Ticimax ve Trendyol katalog dosyaları analiz edilir, onay sonrası içeri aktarılır.</p>
            </button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUploadOpen((current) => !current)}
              title={uploadOpen ? "Yükleme alanını kapat" : "Yükleme alanını aç"}
              aria-label={uploadOpen ? "Yükleme alanını kapat" : "Yükleme alanını aç"}
            >
              {uploadOpen ? <X size={16} /> : <Plus size={16} />}
            </Button>
          </div>
        </CardHeader>
        {uploadOpen ? (
          <CardBody id="katalog-yukleme-paneli">
            <label
              className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--panel-strong)] p-6 text-center"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const files = Array.from(event.dataTransfer.files);
                if (files.length) submit(files);
              }}
            >
              <Upload className="mb-3 text-[var(--primary)]" size={28} />
              <span className="text-sm font-medium">Katalog Excel dosyalarını buraya sürükle veya seç</span>
              <span className="mt-1 text-xs text-[var(--muted)]">.xlsx ve .xls dosyaları desteklenir; Ticimax için üç dosyayı birlikte seçebilirsiniz</span>
              <input
                ref={inputRef}
                className="sr-only"
                type="file"
                multiple
                accept=".xlsx,.xls"
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []);
                  if (files.length) submit(files);
                  event.currentTarget.value = "";
                }}
              />
              <Button className="mt-4" type="button" variant="secondary" disabled={isPending} onClick={() => inputRef.current?.click()}>
                <FileSpreadsheet size={16} />
                Katalog Dosyası Ekle
              </Button>
            </label>
            {message ? <p className="mt-3 text-sm text-[var(--primary)]">{message}</p> : null}
            {warnings.length ? (
              <div className="mt-3 rounded-md border border-[color-mix(in_srgb,var(--warning)_45%,var(--border))] p-3 text-sm text-[var(--warning)]">
                {warnings.map((warning) => (
                  <div key={warning}>{warning}</div>
                ))}
              </div>
            ) : null}
          </CardBody>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <button
                className="min-w-0 flex-1 text-left"
                type="button"
                onClick={() => setFiltersOpen((current) => !current)}
                aria-expanded={filtersOpen}
                aria-controls="katalog-filtre-paneli"
              >
                <h2 className="text-base font-semibold">Kayıtlı Ürünler</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
              </button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setFiltersOpen((current) => !current)}
                title={filtersOpen ? "Filtreleri kapat" : "Filtreleri aç"}
                aria-label={filtersOpen ? "Filtreleri kapat" : "Filtreleri aç"}
              >
                {filtersOpen ? <X size={16} /> : <Plus size={16} />}
              </Button>
            </div>
            <input
              className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              placeholder="Ürün kodu, ürün adı, barkod veya URL ara"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </CardHeader>
        <CardBody>
          {filtersOpen ? (
            <form id="katalog-filtre-paneli" className="mb-4 space-y-3">
              {query.trim().length >= 3 ? <input name="q" type="hidden" value={query.trim()} /> : null}
              <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto] md:items-end">
                <label className="block">
                  <span className="text-xs font-medium uppercase text-[var(--muted)]">Sırala</span>
                  <select
                    className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
                    name="sortBy"
                    defaultValue={sortBy}
                  >
                    <option value="platformCode">Platform Adı + Ürün Kodu</option>
                    <option value="platformName">Platform Adı + Ürün Adı</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium uppercase text-[var(--muted)]">Sıralama Yönü</span>
                  <select
                    className="mt-1 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
                    name="sortDir"
                    defaultValue={sortDir}
                  >
                    <option value="asc">A → Z</option>
                    <option value="desc">Z → A</option>
                  </select>
                </label>
                <Button type="submit" variant="secondary">
                  Uygula
                </Button>
              </div>
              <fieldset className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                <legend className="px-1 text-xs font-medium uppercase text-[var(--muted)]">Platform</legend>
                <div className="grid gap-3 md:grid-cols-2">
                  {platformGroups.map((group) => (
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
                <Button type="submit" variant="secondary">
                  Filtrele
                </Button>
                {(query || activePlatforms.length || sortBy !== "platformCode" || sortDir !== "asc") ? (
                  <Button asChild variant="secondary">
                    <Link href="/katalog">Filtreleri temizle</Link>
                  </Button>
                ) : null}
              </div>
            </form>
          ) : null}

          <div className="mb-3 text-sm text-[var(--muted)]">
            {totalCount} ürün bulundu. Sayfa {page} / {pageCount}
            {totalCount ? `, ${firstVisibleProduct}-${lastVisibleProduct} arası gösteriliyor.` : "."}
          </div>
          <div className="hidden">
            <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <input
                ref={(input) => {
                  if (input) input.indeterminate = partiallySelected;
                }}
                className="h-4 w-4 accent-[var(--primary)]"
                type="checkbox"
                checked={allSelected}
                disabled={!productIds.length}
                onChange={toggleAllProducts}
              />
              <span>Tümünü seç</span>
              <span className="text-xs">{selectedCount ? `${selectedCount} ürün seçildi` : "Silmek için ürün seçebilirsiniz."}</span>
            </label>
            <Button type="button" variant="danger" disabled={!selectedCount || isPending} onClick={() => setPendingDeleteIds(selected)}>
              <Trash2 size={16} />
              Seçili Ürünleri Sil
            </Button>
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <input
                ref={(input) => {
                  if (input) input.indeterminate = partiallySelected;
                }}
                className="h-4 w-4 accent-[var(--primary)]"
                type="checkbox"
                checked={allSelected}
                disabled={!productIds.length}
                onChange={toggleAllProducts}
              />
              <span>Bu Sayfadaki Tüm Ürünleri Seç</span>
              <span className="text-xs">
                {filterSelectionActive
                  ? `Filtreye uyan ${totalCount.toLocaleString("tr-TR")} ürün seçildi.`
                  : selectedCount
                    ? `Bu sayfadaki ${selectedCount.toLocaleString("tr-TR")} ürün seçildi.`
                    : "Silmek için ürün seçebilirsiniz."}
              </span>
            </label>
            <Button type="button" variant="danger" disabled={!deleteSelectedCount || isPending} onClick={() => setPendingDelete({ mode: filterSelectionActive ? "filter" : "page", ids: selected })}>
              <Trash2 size={16} />
              Seçili Ürünleri Sil
            </Button>
          </div>
          {selectedCount && !filterSelectionActive ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3 text-sm">
              <div className="text-[var(--muted)]">Bu sayfadaki {selectedCount.toLocaleString("tr-TR")} ürün seçildi.</div>
              <Button type="button" variant="secondary" disabled={!totalCount || isPending} onClick={selectFilteredProducts}>
                Filtreye Uyan Tüm Ürünleri Seç
              </Button>
            </div>
          ) : null}
          {filterSelectionActive ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3 text-sm">
              <div className="text-[var(--muted)]">
                Filtreye uyan {totalCount.toLocaleString("tr-TR")} ürün seçildi. Bu seçim tüm sayfalardaki sonuçları kapsar.
              </div>
              <Button type="button" variant="secondary" disabled={isPending} onClick={clearSelection}>
                Seçimi Temizle
              </Button>
            </div>
          ) : null}
          {products.length ? (
            <div className="overflow-x-auto rounded-md border border-[var(--border)]">
              <div className="grid min-w-[940px] grid-cols-[24px_minmax(92px,120px)_minmax(220px,1fr)_minmax(88px,120px)_minmax(92px,120px)_minmax(180px,260px)] gap-3 bg-[var(--panel-strong)] px-4 py-2 text-xs font-medium uppercase text-[var(--muted)]">
                <div aria-label="Seçim" />
                <div>Ürün Kodu</div>
                <div>Ürün Adı/Açıklaması</div>
                <div>Platform</div>
                <div className="text-right">Satış Fiyatı</div>
                <div>Ürün URL</div>
              </div>
              {products.map((product) => (
                <article
                  key={product.id}
                  role="button"
                  tabIndex={0}
                  className="grid min-w-[940px] cursor-pointer gap-3 border-t border-[var(--border)] px-4 py-3 text-sm transition hover:bg-[color-mix(in_srgb,var(--panel-strong)_72%,var(--primary))] lg:grid-cols-[24px_minmax(92px,120px)_minmax(220px,1fr)_minmax(88px,120px)_minmax(92px,120px)_minmax(180px,260px)] lg:items-center"
                  title={product.salesUrl ? `${product.name} ürününü önizle` : "Ürün URL bilgisi yok"}
                  onClick={() => openProduct(product)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openProduct(product);
                    }
                  }}
                >
                  <label className="flex items-center" title="Silmek için seç" onClick={(event) => event.stopPropagation()}>
                    <input
                      className="h-4 w-4 accent-[var(--primary)]"
                      type="checkbox"
                      checked={selected.includes(product.id)}
                      onChange={() => toggleProduct(product.id)}
                    />
                  </label>
                  <div className="truncate font-semibold">{product.productCode}</div>
                  <div className="min-w-0 truncate font-medium">{product.name}</div>
                  <div>{product.platformName}</div>
                  <div className="font-semibold lg:text-right">{product.listPrice}</div>
                  <div className="min-w-0 truncate text-[var(--primary)]">{normalizeProductUrl(product.salesUrl) ?? "-"}</div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-6 text-center text-sm text-[var(--muted)]">
              Henüz kayıtlı ürün yok.
            </div>
          )}
          {pageCount > 1 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--muted)]">
              <span>
                Sayfa {page} / {pageCount}
              </span>
              <div className="flex items-center gap-2">
                <PageButton href={getPageHref(searchParams, pathname, 1)} disabled={page <= 1}>
                  İlk
                </PageButton>
                <PageButton href={getPageHref(searchParams, pathname, Math.max(page - 10, 1))} disabled={page <= 1}>
                  -10
                </PageButton>
                <PageButton href={getPageHref(searchParams, pathname, page - 1)} disabled={page <= 1}>
                  Önceki
                </PageButton>
                <PageButton href={getPageHref(searchParams, pathname, page + 1)} disabled={page >= pageCount}>
                  Sonraki
                </PageButton>
                <PageButton href={getPageHref(searchParams, pathname, Math.min(page + 10, pageCount))} disabled={page >= pageCount}>
                  +10
                </PageButton>
                <PageButton href={getPageHref(searchParams, pathname, pageCount)} disabled={page >= pageCount}>
                  Son
                </PageButton>
              </div>
            </div>
          ) : null}
        </CardBody>
      </Card>

      {pendingDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">{scopedDeleteModalTitle}</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">{scopedDeleteModalDescription}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isPending} onClick={() => setPendingDelete(null)}>
                Vazgeç
              </Button>
              <Button type="button" variant="danger" disabled={isPending} onClick={confirmDeleteProducts}>
                Onayla
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {analysis ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">Katalog aktarımı onayı</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {analysis.platformName} platformundan gelen {analysis.productCount} ürün sisteme yüklenecek. Onaylıyor musunuz?
            </p>
            {analysis.existingCount ? (
              <div className="mt-3 rounded-md border border-[color-mix(in_srgb,var(--warning)_45%,var(--border))] p-3 text-sm text-[var(--warning)]">
                Yüklemek istediğiniz {analysis.existingCount} ürün kaydı sistemde mevcut. Nasıl devam etmek istiyorsunuz?
              </div>
            ) : null}
            {analysis.warnings.length ? (
              <div className="mt-3 space-y-1 text-sm text-[var(--warning)]">
                {analysis.warnings.map((warning) => (
                  <div key={warning}>{warning}</div>
                ))}
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isPending}
                onClick={() => {
                  setAnalysis(null);
                  setPendingFiles([]);
                }}
              >
                Vazgeç
              </Button>
              <Button type="button" disabled={isPending} onClick={() => confirmImport(analysis.existingCount ? "overwrite" : "skip")}>
                {analysis.existingCount ? "Üzerine Yaz ve Güncelle" : "Yükle"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {uploadProgress ? <CatalogProgressOverlay progress={uploadProgress} onCancel={requestImportCancel} /> : null}
    </div>
  );
}

function CatalogProgressOverlay({ progress, onCancel }: { progress: CatalogUploadProgress; onCancel: (importToken?: string) => void }) {
  const percent = Math.round(progress.progress);
  const loadedCount = progress.total ? Math.min(progress.total, Math.max(1, Math.floor((progress.total * percent) / 100))) : undefined;
  const title = progress.phase === "analyzing" ? "Katalog dosyaları inceleniyor" : "Ürünler kataloğa aktarılıyor";
  const description =
    progress.phase === "analyzing"
      ? "Excel dosyalarındaki ürün, URL ve görsel eşleşmeleri hazırlanıyor."
      : progress.total
        ? `${loadedCount?.toLocaleString("tr-TR")} / ${progress.total.toLocaleString("tr-TR")} ürün işleniyor.`
        : "Ürün kayıtları sisteme aktarılıyor.";

  return (
    <div className="fixed bottom-5 right-5 z-[60] w-[min(420px,calc(100vw-2rem))] rounded-lg border border-[var(--border)] bg-[var(--panel)] p-4 shadow-2xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="mt-1 text-xs text-[var(--muted)]">{description}</div>
        </div>
        <div className="text-sm font-semibold text-[var(--primary)]">%{percent}</div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--panel-strong)]">
        <div className="h-full rounded-full bg-[var(--primary)] transition-all duration-500" style={{ width: `${percent}%` }} />
      </div>
      {progress.phase === "importing" ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--muted)]">
            {progress.cancelRequested ? "İptal isteği gönderildi; aktif parça tamamlanınca işlem duracak." : "İsterseniz aktarımı durdurabilirsiniz."}
          </div>
          <Button type="button" variant="secondary" className="h-8 px-2.5" disabled={progress.cancelRequested} onClick={() => onCancel(progress.importToken)}>
            İptal et
          </Button>
        </div>
      ) : null}
    </div>
  );
}
