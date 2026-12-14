import { AppShell } from "@/components/app-shell";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { listDatabaseBackups } from "@/lib/database-backup";
import { marketplaceDefinitions } from "@/lib/marketplaces";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage() {
  const marketplaces = await prisma.marketplace.findMany({
    where: { code: { in: marketplaceDefinitions.map((marketplace) => marketplace.code) } },
    select: {
      code: true,
      name: true,
      _count: {
        select: {
          orders: true,
          catalogs: true
        }
      }
    }
  });
  const productCounts = await prisma.product.groupBy({
    by: ["marketplaceId"],
    _count: { id: true }
  });
  const backups = await listDatabaseBackups();
  const erpSettings = await prisma.erpSettings.findUnique({
    where: { id: "default" },
    select: {
      brand: true,
      version: true,
      sqlServerAddress: true,
      databaseName: true,
      defaultCompanyDatabase: true,
      defaultCompanyName: true,
      defaultPeriodCode: true,
      username: true,
      passwordCiphertext: true
    }
  });
  const marketplaceIds = await prisma.marketplace.findMany({
    where: { code: { in: marketplaceDefinitions.map((marketplace) => marketplace.code) } },
    select: { id: true, code: true }
  });
  const productCountByCode = new Map(
    productCounts
      .map((count) => {
        const marketplace = marketplaceIds.find((item) => item.id === count.marketplaceId);
        return marketplace ? [marketplace.code, count._count.id] as const : undefined;
      })
      .filter((item): item is readonly [typeof marketplaceDefinitions[number]["code"], number] => Boolean(item))
  );
  const statsByCode = new Map(marketplaces.map((marketplace) => [marketplace.code, marketplace]));
  const resetStats = marketplaceDefinitions.map((marketplace) => {
    const stats = statsByCode.get(marketplace.code);

    return {
      code: marketplace.code,
      name: marketplace.name,
      group: marketplace.group,
      orderCount: stats?._count.orders ?? 0,
      productCount: productCountByCode.get(marketplace.code) ?? 0,
      catalogCount: stats?._count.catalogs ?? 0
    };
  });

  return (
    <AppShell title="Ayarlar" description="Varsayılan KDV, platform ve sistem davranışı ayarları.">
      <SettingsPanel
        resetStats={resetStats}
        initialBackups={backups}
        initialErpSettings={{
          brand: erpSettings?.brand ?? "",
          version: erpSettings?.version ?? "",
          sqlServerAddress: erpSettings?.sqlServerAddress ?? "",
          databaseName: erpSettings?.databaseName ?? "",
          defaultCompanyDatabase: erpSettings?.defaultCompanyDatabase ?? "",
          defaultCompanyName: erpSettings?.defaultCompanyName ?? "",
          defaultPeriodCode: erpSettings?.defaultPeriodCode ?? "",
          username: erpSettings?.username ?? "",
          hasPassword: Boolean(erpSettings?.passwordCiphertext)
        }}
      />
    </AppShell>
  );
}
