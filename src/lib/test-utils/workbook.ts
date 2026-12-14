import * as XLSX from "xlsx";

export function testWorkbook(rows: Record<string, string | number>[]): Buffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Veriler");

  return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }) as Buffer;
}
