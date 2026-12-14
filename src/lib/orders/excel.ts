import * as XLSX from "xlsx";
import type { RawWorkbook } from "./types";

export function readWorkbookFromBuffer(buffer: Buffer): RawWorkbook {
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: false,
    raw: false
  });

  return {
    sheets: workbook.SheetNames.map((name) => {
      const sheet = workbook.Sheets[name];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
        raw: false,
        blankrows: false
      });

      return { name, rows };
    })
  };
}
