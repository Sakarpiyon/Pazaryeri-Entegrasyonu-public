export function asText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

export function asNumber(value: unknown): number {
  let text = asText(value).replace(/\s/g, "");
  if (!text) return 0;

  if (text.includes(",") && text.includes(".")) {
    text = text.lastIndexOf(",") > text.lastIndexOf(".")
      ? text.replace(/\./g, "").replace(",", ".")
      : text.replace(/,/g, "");
  } else if (text.includes(",")) {
    text = text.replace(",", ".");
  }

  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseTurkishDate(value: unknown): Date | undefined {
  const text = asText(value);
  if (!text) return undefined;

  const match = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/);
  if (!match) {
    const fallback = new Date(text);
    return Number.isNaN(fallback.getTime()) ? undefined : fallback;
  }

  const [, day, month, year, hour = "0", minute = "0"] = match;
  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute)
  );
}

export function buildRowPayload(headers: string[], row: unknown[]) {
  return headers.reduce<Record<string, unknown>>((payload, header, index) => {
    if (header) payload[header] = row[index] ?? "";
    return payload;
  }, {});
}

export function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}
