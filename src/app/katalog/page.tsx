import { AppShell } from "@/components/app-shell";
import { CatalogPanel } from "@/components/catalog/catalog-panel";
import { marketplaceDefinitions } from "@/lib/marketplaces";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type CatalogPageSearchParams = {
  q?: string;
  page?: string;
  platforms?: string | string[];
  sortBy?: string;
  sortDir?: string;
};

function splitCsv(value?: string | string[]) {
  const source = Array.isArray(value) ? value.join(",") : value;
  return source?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
}

function normalizeSortBy(value?: string): "platformCode" | "platformName" {
  return value === "platformName" ? "platformName" : "platformCode";
}

function normalizeSortDir(value?: string): "asc" | "desc" {
  return value === "desc" ? "desc" : "asc";
}

export default async function CatalogPage({
  searchParams
}: {
  searchParams: Promise<CatalogPageSearchParams>;
}) {
  const { q, page, platforms, sortBy, sortDir } = await searchParams;
  const normalizedQuery = q?.trim();
  const effectiveQuery = normalizedQuery && normalizedQuery.length >= 3 ? normalizedQuery : undefined;
  const activePlatforms = splitCsv(platforms);
  const activeSortBy = normalizeSortBy(sortBy);
  const activeSortDir = normalizeSortDir(sortDir);
  const pageSize = 100;
  const requestedPage = Number.parseInt(page ?? "1", 10);
  const currentPage = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const marketplaces = await prisma.marketplace.findMany({
    select: {
      id: true,
      code: true,
      name: true
    }
  });
  const marketplaceById = new Map(marketplaces.map((marketplace) => [marketplace.id, marketplace]));
  const selectedMarketplaceIds = activePlatforms.length
    ? marketplaces.filter((marketplace) => activePlatforms.includes(marketplace.code)).map((marketplace) => marketplace.id)
    : [];
  const products = await prisma.product.findMany({
    where: {
      ...(selectedMarketplaceIds.length ? { marketplaceId: { in: selectedMarketplaceIds } } : {}),
      ...(effectiveQuery
        ? {
            OR: [
              { productCode: { contains: effectiveQuery } },
              { name: { contains: effectiveQuery } },
              { barcode: { contains: effectiveQuery } },
              { salesUrl: { contains: effectiveQuery } }
            ]
          }
        : {})
    }
  });

  const rows = products
    .map((product) => {
      const marketplace = marketplaceById.get(product.marketplaceId);

      return {
        id: product.id,
        platformCode: marketplace?.code ?? "",
        platformName: marketplace?.name ?? "-",
        productCode: product.productCode,
        barcode: product.barcode,
        name: product.name,
        salesUrl: product.salesUrl,
        imageUrl: product.imageUrl,
        listPrice: product.listPrice === null ? "-" : formatMoney(Number(product.listPrice)),
        vatRate: product.vatRate === null ? "-" : `%${Number(product.vatRate).toLocaleString("tr-TR")}`
      };
    })
    .sort((a, b) => {
      const platformCompare = a.platformName.localeCompare(b.platformName, "tr-TR");
      const secondaryCompare = activeSortBy === "platformName"
        ? a.name.localeCompare(b.name, "tr-TR")
        : a.productCode.localeCompare(b.productCode, "tr-TR");
      const result = platformCompare || secondaryCompare;
      return activeSortDir === "asc" ? result : -result;
    });
  const totalCount = rows.length;
  const pageCount = Math.max(Math.ceil(totalCount / pageSize), 1);
  const safePage = Math.min(currentPage, pageCount);
  const pagedRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const platformOptions = marketplaceDefinitions.map((marketplace) => ({
    code: marketplace.code,
    name: marketplace.name,
    group: marketplace.group
  }));

  return (
    <AppShell
      title="Ürün Kataloğu"
      description="Platform ürün listelerini yükle, fiyat ve açıklama farklarını takip et."
    >
      <CatalogPanel
        products={pagedRows}
        totalCount={totalCount}
        page={safePage}
        pageCount={pageCount}
        pageSize={pageSize}
        initialQuery={q}
        activePlatforms={activePlatforms}
        sortBy={activeSortBy}
        sortDir={activeSortDir}
        platformOptions={platformOptions}
      />
    </AppShell>
  );
}
