import { asNumber, asText, buildRowPayload } from "@/lib/orders/parsing";
import type { RawSheet, RawWorkbook } from "@/lib/orders/types";
import type { CatalogAdapter, CatalogParseResult, NormalizedCatalogProduct } from "../types";

const urlHeaders = ["Sorgu Url", "Sayfa Tip", "Hedef ID"];
const productHeaders = ["URUNKARTIID", "URUNID", "STOKKODU", "URUNADI"];
const imageHeaders = ["RESİM ID", "Resim Adı", "Urun Kartı ID"];
const ticimaxBaseUrl = (process.env.TICIMAX_BASE_URL || "https://magaza.example.test").replace(/\/+$/, "");
const ticimaxImageBaseUrl = `${ticimaxBaseUrl}/Uploads/UrunResimleri/buyuk`;

function findSheet(workbook: RawWorkbook, requiredHeaders: string[]) {
  return workbook.sheets.find((sheet) => sheet.rows.some((row) => requiredHeaders.every((header) => row.map(asText).includes(header))));
}

function headerIndex(sheet: RawSheet, requiredHeaders: string[]) {
  return sheet.rows.findIndex((row) => requiredHeaders.every((header) => row.map(asText).includes(header)));
}

function mapColumns(headers: string[]) {
  return headers.reduce<Record<string, number>>((map, header, index) => {
    if (header) map[header] = index;
    return map;
  }, {});
}

function cell(row: unknown[], map: Record<string, number>, header: string) {
  const index = map[header];
  return index === undefined ? "" : row[index];
}

function normalizeRelativeUrl(value: string) {
  const path = value.trim();
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return `${ticimaxBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

function normalizeImageUrl(value: string) {
  const imageName = value.trim();
  if (!imageName) return undefined;
  if (/^https?:\/\//i.test(imageName)) return imageName;
  return `${ticimaxImageBaseUrl}/${encodeURIComponent(imageName)}`;
}

function nameFromUrl(url: string, fallback: string) {
  return url.replace(/^\//, "").replace(/-\d+$/, "").replace(/-/g, " ").trim() || fallback;
}

function parseSheetRows(sheet: RawSheet, requiredHeaders: string[]) {
  const index = headerIndex(sheet, requiredHeaders);
  if (index < 0) return null;

  const headers = sheet.rows[index].map(asText);
  return {
    headers,
    map: mapColumns(headers),
    rows: sheet.rows.slice(index + 1)
  };
}

function findProductSheet(workbooks: RawWorkbook[]) {
  for (const workbook of workbooks) {
    const sheet = findSheet(workbook, productHeaders);
    if (sheet) return sheet;
  }

  return undefined;
}

function findUrlSheet(workbooks: RawWorkbook[]) {
  for (const workbook of workbooks) {
    const sheet = findSheet(workbook, urlHeaders);
    if (sheet) return sheet;
  }

  return undefined;
}

function findImageSheet(workbooks: RawWorkbook[]) {
  for (const workbook of workbooks) {
    const sheet = findSheet(workbook, imageHeaders);
    if (sheet) return sheet;
  }

  return undefined;
}

function parseUrlByCardId(sheet: RawSheet) {
  const parsed = parseSheetRows(sheet, urlHeaders);
  if (!parsed) return new Map<string, string>();

  const urls = new Map<string, string>();
  for (const row of parsed.rows) {
    const pageType = asText(cell(row, parsed.map, "Sayfa Tip"));
    if (pageType !== "3") continue;

    const cardId = asText(cell(row, parsed.map, "Hedef ID"));
    const salesUrl = normalizeRelativeUrl(asText(cell(row, parsed.map, "Sorgu Url")));
    if (cardId && salesUrl && !urls.has(cardId)) {
      urls.set(cardId, salesUrl);
    }
  }

  return urls;
}

function parseImageByCardId(sheet: RawSheet) {
  const parsed = parseSheetRows(sheet, imageHeaders);
  if (!parsed) return new Map<string, string>();

  const images = new Map<string, { order: number; imageUrl: string }>();
  for (const row of parsed.rows) {
    const cardId = asText(cell(row, parsed.map, "Urun Kartı ID"));
    const imageUrl = normalizeImageUrl(asText(cell(row, parsed.map, "Resim Buyuk Yolu")) || asText(cell(row, parsed.map, "Resim Yolu")) || asText(cell(row, parsed.map, "Resim Adı")));
    if (!cardId || !imageUrl) continue;

    const order = asNumber(cell(row, parsed.map, "Sıra")) ?? Number.MAX_SAFE_INTEGER;
    const current = images.get(cardId);
    if (!current || order < current.order) {
      images.set(cardId, { order, imageUrl });
    }
  }

  return new Map([...images.entries()].map(([cardId, image]) => [cardId, image.imageUrl]));
}

function parseCombinedTicimaxProducts(productSheet: RawSheet, urlSheet?: RawSheet, imageSheet?: RawSheet): CatalogParseResult {
  const parsedProducts = parseSheetRows(productSheet, productHeaders);
  if (!parsedProducts) {
    return { marketplace: "TICIMAX", products: [], warnings: ["Ticimax temel ürün dosyası okunamadı."] };
  }

  const urlByCardId = urlSheet ? parseUrlByCardId(urlSheet) : new Map<string, string>();
  const imageByCardId = imageSheet ? parseImageByCardId(imageSheet) : new Map<string, string>();
  const products: NormalizedCatalogProduct[] = [];
  const seen = new Set<string>();

  for (const row of parsedProducts.rows) {
    const cardId = asText(cell(row, parsedProducts.map, "URUNKARTIID"));
    const productCode = asText(cell(row, parsedProducts.map, "STOKKODU"));
    const name = asText(cell(row, parsedProducts.map, "URUNADI"));
    if (!cardId || !productCode || !name || seen.has(productCode)) continue;

    seen.add(productCode);
    products.push({
      marketplace: "TICIMAX",
      productCode,
      barcode: asText(cell(row, parsedProducts.map, "BARKOD")) || undefined,
      name,
      salesUrl: urlByCardId.get(cardId),
      imageUrl: imageByCardId.get(cardId),
      listPrice: asNumber(cell(row, parsedProducts.map, "SATISFIYATI")) ?? undefined,
      vatRate: asNumber(cell(row, parsedProducts.map, "KDVORANI")) ?? undefined,
      rawPayload: {
        ...buildRowPayload(parsedProducts.headers, row),
        ticimaxCardId: cardId,
        ticimaxProductId: asText(cell(row, parsedProducts.map, "URUNID")),
        currency: asText(cell(row, parsedProducts.map, "PARABIRIMI")) || undefined
      }
    });
  }

  const warnings: string[] = [];
  if (!urlSheet) warnings.push("Ticimax URL dosyası bulunmadı; ürün URL alanları boş kalacak.");
  if (!imageSheet) warnings.push("Ticimax görsel dosyası bulunmadı; ürün görsel alanları boş kalacak.");

  return { marketplace: "TICIMAX", products, warnings };
}

function parseUrlOnlyTicimaxProducts(workbook: RawWorkbook): CatalogParseResult {
  const sheet = findSheet(workbook, urlHeaders);
  if (!sheet) return { marketplace: "TICIMAX", products: [], warnings: ["Ticimax katalog sayfası bulunamadı."] };

  const parsed = parseSheetRows(sheet, urlHeaders);
  if (!parsed) return { marketplace: "TICIMAX", products: [], warnings: ["Ticimax katalog başlıkları okunamadı."] };

  const products: NormalizedCatalogProduct[] = parsed.rows
    .flatMap((row) => {
      const pageType = asText(cell(row, parsed.map, "Sayfa Tip"));
      if (pageType !== "3") return [];

      const productCode = asText(cell(row, parsed.map, "Hedef ID"));
      const salesUrl = normalizeRelativeUrl(asText(cell(row, parsed.map, "Sorgu Url")));
      return {
        marketplace: "TICIMAX",
        productCode,
        name: nameFromUrl(salesUrl ?? "", productCode),
        salesUrl,
        rawPayload: buildRowPayload(parsed.headers, row)
      } satisfies NormalizedCatalogProduct & { salesUrl?: string };
    })
    .filter((product) => product.productCode && product.salesUrl);

  return {
    marketplace: "TICIMAX",
    products,
    warnings: ["Ticimax URL anahtar dosyası tek başına yüklendi; fiyat, KDV ve görsel alanları katalogda boş bırakılır."]
  };
}

export const ticimaxCatalogAdapter: CatalogAdapter = {
  code: "TICIMAX",
  label: "Ticimax",
  detect: (workbook) => Boolean(findSheet(workbook, urlHeaders) || findSheet(workbook, productHeaders)),
  parseProducts(workbook) {
    const productSheet = findProductSheet([workbook]);
    if (productSheet) return parseCombinedTicimaxProducts(productSheet, findUrlSheet([workbook]), findImageSheet([workbook]));

    return parseUrlOnlyTicimaxProducts(workbook);
  },
  detectMany(workbooks) {
    return Boolean(findProductSheet(workbooks) && (findUrlSheet(workbooks) || findImageSheet(workbooks)));
  },
  parseProductsMany(workbooks) {
    const productSheet = findProductSheet(workbooks);
    if (!productSheet) {
      return { marketplace: "TICIMAX", products: [], warnings: ["Ticimax temel ürün dosyası bulunmadı."] };
    }

    return parseCombinedTicimaxProducts(productSheet, findUrlSheet(workbooks), findImageSheet(workbooks));
  }
};
