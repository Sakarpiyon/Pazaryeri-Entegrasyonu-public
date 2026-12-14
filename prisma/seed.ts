import { PrismaClient, MarketplaceCode, UserRole } from "@prisma/client";
import { marketplaceDefinitions } from "../src/lib/marketplaces";

const prisma = new PrismaClient();

async function main() {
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

  await prisma.user.upsert({
    where: { email: "admin@local.test" },
    update: {},
    create: {
      name: "Yerel Yönetici",
      email: "admin@local.test",
      role: UserRole.ADMIN
    }
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
