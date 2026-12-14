import { MarketplaceCode, Prisma, UploadedFileStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeKey } from "@/lib/utils";
import { marketplaceDefinitions, sortMarketplaceDefinitions } from "@/lib/marketplaces";
import type { NormalizedOrder } from "./types";

function jsonPayload(payload?: Record<string, unknown>): Prisma.InputJsonValue | undefined {
  return payload ? (payload as Prisma.InputJsonObject) : undefined;
}

export async function ensureDefaultData() {
  const legacyCompanySite = await prisma.marketplace.findUnique({
    where: { code: MarketplaceCode.FIRMA_SITESI }
  });
  const ticimax = await prisma.marketplace.findUnique({
    where: { code: MarketplaceCode.TICIMAX }
  });

  if (legacyCompanySite && !ticimax) {
    await prisma.marketplace.update({
      where: { id: legacyCompanySite.id },
      data: { code: MarketplaceCode.TICIMAX, name: "Ticimax", isActive: true }
    });
  } else if (legacyCompanySite) {
    await prisma.marketplace.update({
      where: { id: legacyCompanySite.id },
      data: { name: "Ticimax Eski Kayıt", isActive: false }
    });
  }

  for (const marketplace of marketplaceDefinitions) {
    await prisma.marketplace.upsert({
      where: { code: marketplace.code },
      update: { name: marketplace.name, isActive: true },
      create: { code: marketplace.code, name: marketplace.name }
    });
  }

  return prisma.user.upsert({
    where: { email: "admin@local.test" },
    update: {},
    create: {
      name: "Yerel Yönetici",
      email: "admin@local.test",
      role: "ADMIN"
    }
  });
}

export async function saveParsedOrders(params: {
  originalName: string;
  sha256: string;
  mimeType?: string;
  size: number;
  marketplace: MarketplaceCode;
  orders: NormalizedOrder[];
  overwriteExisting?: boolean;
}) {
  const user = await ensureDefaultData();
  const marketplace = await prisma.marketplace.findUniqueOrThrow({
    where: { code: params.marketplace }
  });

  const uploadedFile = await prisma.uploadedFile.upsert({
    where: { sha256: params.sha256 },
    update: {
      status: UploadedFileStatus.PARSED,
      marketplaceId: marketplace.id,
      errorMessage: null
    },
    create: {
      originalName: params.originalName,
      sha256: params.sha256,
      mimeType: params.mimeType,
      size: params.size,
      status: UploadedFileStatus.PARSED,
      marketplaceId: marketplace.id,
      uploadedById: user.id
    }
  });

  for (const order of params.orders) {
    if (params.overwriteExisting) {
      await prisma.order.deleteMany({
        where: {
          marketplaceId: marketplace.id,
          orderNumber: order.orderNumber,
          orderDate: order.orderDate ?? null
        }
      });
    }

    await prisma.order.create({
      data: {
        marketplaceId: marketplace.id,
        uploadedFileId: uploadedFile.id,
        createdById: user.id,
        orderNumber: order.orderNumber,
        packageNumber: order.packageNumber ?? "",
        cargoCompany: order.cargoCompany,
        cargoCode: order.cargoCode,
        status: order.status,
        orderDate: order.orderDate,
        dueDate: order.dueDate,
        shippedAt: order.shippedAt,
        deliveredAt: order.deliveredAt,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        shippingAddress: order.shippingAddress,
        invoiceAddress: order.invoiceAddress,
        invoiceCustomer: order.invoiceCustomer,
        invoiceTitle: order.invoiceTitle,
        invoiceTaxNumber: order.invoiceTaxNumber,
        invoiceTaxOffice: order.invoiceTaxOffice,
        country: order.country,
        customerNote: order.customerNote,
        sellerPrivateNote: order.sellerPrivateNote,
        rawPayload: jsonPayload(order.rawPayload),
        items: {
          create: order.items.map((item) => ({
            barcode: item.barcode,
            productCode: item.productCode,
            productName: item.productName,
            brand: item.brand,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            salesAmount: item.salesAmount,
            discountAmount: item.discountAmount,
            marketplaceDiscount: item.marketplaceDiscount,
            commissionRate: item.commissionRate,
            vatRate: item.vatRate,
            invoiceAmount: item.invoiceAmount,
            gtipCode: item.gtipCode,
            imageUrl: item.imageUrl,
            productUrl: item.productUrl,
            rawPayload: jsonPayload(item.rawPayload)
          }))
        },
        totals: {
          create: order.totals
        }
      }
    });
  }

  return uploadedFile;
}

export async function findDuplicateOrders(params: {
  marketplace: MarketplaceCode;
  orders: NormalizedOrder[];
}) {
  const marketplace = await prisma.marketplace.findUnique({
    where: { code: params.marketplace }
  });

  if (!marketplace) return [];

  const duplicates = [];
  for (const order of params.orders) {
    const existing = await prisma.order.findFirst({
      where: {
        marketplaceId: marketplace.id,
        orderNumber: order.orderNumber,
        orderDate: order.orderDate ?? null
      },
      select: {
        orderNumber: true,
        orderDate: true,
        customerName: true
      }
    });

    if (existing) duplicates.push(existing);
  }

  return duplicates;
}

export async function splitDuplicateOrders(params: {
  marketplace: MarketplaceCode;
  orders: NormalizedOrder[];
}) {
  const marketplace = await prisma.marketplace.findUnique({
    where: { code: params.marketplace }
  });

  if (!marketplace) {
    return { duplicates: [], importable: params.orders };
  }

  const duplicates: NormalizedOrder[] = [];
  const importable: NormalizedOrder[] = [];

  for (const order of params.orders) {
    const existing = await prisma.order.findFirst({
      where: {
        marketplaceId: marketplace.id,
        orderNumber: order.orderNumber,
        orderDate: order.orderDate ?? null
      },
      select: { id: true }
    });

    if (existing) duplicates.push(order);
    else importable.push(order);
  }

  return { duplicates, importable };
}

export async function markOrderReviewed(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { reviewedAt: true }
  });

  if (!order || order.reviewedAt) return;

  await prisma.order.update({
    where: { id: orderId },
    data: {
      reviewedAt: new Date(),
      actionLogs: {
        create: {
          action: "PREVIEW",
          detail: "Sipariş önizlendi."
        }
      }
    }
  });
}

export type SearchOrdersParams = {
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  platforms?: string[];
  uploadIds?: string[];
  includeUnreviewed?: boolean;
  erpTransferStatus?: "pending" | "transferred" | "all";
  sortBy?: "orderNumber" | "orderDate" | "uploadedAt";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
};

function dateRangeFilter(dateFrom?: string, dateTo?: string) {
  if (!dateFrom && !dateTo) return undefined;

  const range: { gte?: Date; lte?: Date } = {};
  if (dateFrom) range.gte = new Date(`${dateFrom}T00:00:00`);
  if (dateTo) range.lte = new Date(`${dateTo}T23:59:59.999`);
  return range;
}

export async function searchOrders(params: SearchOrdersParams = {}) {
  const pageSize = params.pageSize ?? 100;
  const page = Math.max(params.page ?? 1, 1);
  const sortBy = params.sortBy ?? "uploadedAt";
  const sortDir = params.sortDir ?? "desc";
  const orderBy =
    sortBy === "orderNumber"
      ? [{ orderNumber: sortDir }, { createdAt: "desc" }] satisfies Prisma.OrderOrderByWithRelationInput[]
      : sortBy === "orderDate"
        ? [{ orderDate: sortDir }, { createdAt: "desc" }] satisfies Prisma.OrderOrderByWithRelationInput[]
        : [{ createdAt: sortDir }, { orderDate: "desc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
  const orderDate = dateRangeFilter(params.dateFrom, params.dateTo);
  const uploadIds = params.uploadIds?.filter(Boolean) ?? [];
  const platforms = params.platforms?.filter(Boolean) as MarketplaceCode[] | undefined;
  const recentFilter: Prisma.OrderWhereInput | undefined =
    uploadIds.length || params.includeUnreviewed
      ? {
          OR: [
            ...(uploadIds.length ? [{ uploadedFileId: { in: uploadIds } }] : []),
            ...(params.includeUnreviewed ? [{ reviewedAt: null }] : [])
          ]
        }
      : undefined;
  const conditions: Prisma.OrderWhereInput[] = [...(orderDate ? [{ orderDate }] : []), ...(recentFilter ? [recentFilter] : [])];
  if (platforms?.length) {
    conditions.push({
      marketplace: {
        code: { in: platforms }
      }
    });
  }
  if (params.erpTransferStatus === "pending") {
    conditions.push({ erpTransferredAt: null });
  } else if (params.erpTransferStatus === "transferred") {
    conditions.push({ erpTransferredAt: { not: null } });
  }
  const filters: Prisma.OrderWhereInput = conditions.length ? { AND: conditions } : {};

  if (params.query) {
    const normalizedQuery = normalizeKey(params.query);
    const allOrders = await prisma.order.findMany({
      where: filters,
      include: {
        marketplace: true,
        items: true,
        totals: true
      },
      orderBy
    });
    const filteredOrders = allOrders.filter((order) => {
      const searchable = [
        order.orderNumber,
        order.customerName,
        ...order.items.flatMap((item) => [item.productCode ?? "", item.barcode ?? "", item.productName])
      ].join(" ");

      return normalizeKey(searchable).includes(normalizedQuery);
    });
    const total = filteredOrders.length;
    const orders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

    return {
      orders,
      total,
      page,
      pageSize,
      pageCount: Math.max(Math.ceil(total / pageSize), 1)
    };
  }

  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where: filters,
      include: {
        marketplace: true,
        items: true,
        totals: true
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize
    }),
    prisma.order.count({ where: filters })
  ]);

  return {
    orders,
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1)
  };
}

export async function getOrderById(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      marketplace: true,
      items: true,
      totals: true,
      actionLogs: {
        orderBy: { createdAt: "desc" },
        take: 20
      }
    }
  });

  if (!order) return null;

  const productCodes = order.items.map((item) => item.productCode).filter((code): code is string => Boolean(code));
  if (!productCodes.length) return order;

  const products = await prisma.product.findMany({
    where: {
      marketplaceId: order.marketplaceId,
      productCode: { in: productCodes }
    },
    select: {
      productCode: true,
      salesUrl: true,
      imageUrl: true
    }
  });
  const productsByCode = new Map(products.map((product) => [product.productCode.toLocaleUpperCase("tr-TR"), product]));

  return {
    ...order,
    items: order.items.map((item) => {
      const product = item.productCode ? productsByCode.get(item.productCode.toLocaleUpperCase("tr-TR")) : undefined;

      return {
        ...item,
        imageUrl: item.imageUrl ?? product?.imageUrl ?? null,
        productUrl: item.productUrl ?? product?.salesUrl ?? null
      };
    })
  };
}

export async function getOrderNavigation(params: SearchOrdersParams & { currentOrderId: string }) {
  const result = await searchOrders({
    query: params.query,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    platforms: params.platforms,
    uploadIds: params.uploadIds,
    includeUnreviewed: params.includeUnreviewed,
    erpTransferStatus: params.erpTransferStatus,
    sortBy: params.sortBy,
    sortDir: params.sortDir,
    page: 1,
    pageSize: 10000
  });
  const currentIndex = result.orders.findIndex((order) => order.id === params.currentOrderId);

  return {
    previous: currentIndex > 0 ? result.orders[currentIndex - 1] : null,
    next: currentIndex >= 0 && currentIndex < result.orders.length - 1 ? result.orders[currentIndex + 1] : null
  };
}

export async function getLatestParsedUploadId() {
  const upload = await prisma.uploadedFile.findFirst({
    where: {
      status: UploadedFileStatus.PARSED,
      orders: {
        some: {}
      }
    },
    orderBy: { createdAt: "desc" },
    select: { id: true }
  });

  return upload?.id;
}

export async function getMarketplaceFilterOptions() {
  const groupByCode = new Map(marketplaceDefinitions.map((marketplace) => [marketplace.code, marketplace.group]));
  const marketplaces = await prisma.marketplace.findMany({
    where: { isActive: true, code: { in: marketplaceDefinitions.map((marketplace) => marketplace.code) } },
    select: { code: true, name: true },
    orderBy: { name: "asc" }
  });

  return sortMarketplaceDefinitions(
    marketplaces.map((marketplace) => ({
      ...marketplace,
      group: groupByCode.get(marketplace.code) ?? "MARKETPLACE"
    }))
  );
}
