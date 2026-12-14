"use server";

import { MarketplaceCode } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { marketplaceDefinitions } from "@/lib/marketplaces";
import { prisma } from "@/lib/prisma";

function validMarketplaceCodes(codes: string[]) {
  const allowed = new Set(marketplaceDefinitions.map((marketplace) => marketplace.code));
  return Array.from(new Set(codes.filter((code): code is MarketplaceCode => allowed.has(code as MarketplaceCode))));
}

async function productFilterWhere(params: { query?: string; platforms?: string[] }) {
  const marketplaceCodes = validMarketplaceCodes(params.platforms ?? []);
  const marketplaces = marketplaceCodes.length
    ? await prisma.marketplace.findMany({
        where: { code: { in: marketplaceCodes } },
        select: { id: true }
      })
    : [];
  const marketplaceIds = marketplaces.map((marketplace) => marketplace.id);
  const query = params.query?.trim();

  return {
    ...(marketplaceIds.length ? { marketplaceId: { in: marketplaceIds } } : {}),
    ...(query && query.length >= 3
      ? {
          OR: [
            { productCode: { contains: query } },
            { name: { contains: query } },
            { barcode: { contains: query } },
            { salesUrl: { contains: query } }
          ]
        }
      : {})
  };
}

export async function deleteCatalogProductsByFilter(params: { query?: string; platforms?: string[] }) {
  const where = await productFilterWhere(params);
  const result = await prisma.product.deleteMany({ where });

  revalidatePath("/katalog");
  return { ok: true, message: `Filtreye uyan ${result.count} ürün katalogdan silindi.`, deletedCount: result.count };
}
