import * as XLSX from "xlsx";
import type { WeeklySaleRecord } from "./store";

export class DatasetValidationError extends Error {}
export class DatasetProcessingError extends Error {}

export interface ParsedDataset {
  columns: string[];
  rows: Record<string, string>[];
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }

  cells.push(current.trim());
  return cells;
}

function parseCsvRows(text: string, maxRows?: number): string[][] {
  const cleaned = text.replace(/^\uFEFF/, "");
  const lines: string[][] = [];
  let currentLine = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (ch === '"') {
      inQuotes = !inQuotes;
      currentLine += ch;
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && cleaned[i + 1] === "\n") {
        i++;
      }
      if (currentLine.trim().length > 0) {
        lines.push(parseCsvLine(currentLine));
        if (maxRows !== undefined && lines.length >= maxRows + 1) {
          return lines;
        }
      }
      currentLine = "";
    } else {
      currentLine += ch;
    }
  }

  if (currentLine.trim().length > 0) {
    lines.push(parseCsvLine(currentLine));
  }

  return lines;
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).trim();
}

export function readRawHeadersAndRows(
  buffer: Buffer,
  extension: ".csv" | ".xlsx",
  maxRows?: number
): { rawColumns: string[]; rows: Record<string, string>[] } {
  let matrix: string[][];

  if (extension === ".csv") {
    const text = buffer.toString("utf-8");
    matrix = parseCsvRows(text, maxRows);
  } else {
    const workbook = XLSX.read(buffer, {
      type: "buffer",
      cellDates: true,
    });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rawColumns: [], rows: [] };
    }
    const worksheet = workbook.Sheets[firstSheetName];
    const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: "",
      raw: false,
    });

    const limit =
      maxRows !== undefined
        ? Math.min(sheetRows.length, maxRows + 1)
        : sheetRows.length;
    matrix = [];
    for (let i = 0; i < limit; i++) {
      const row = sheetRows[i];
      if (!Array.isArray(row)) continue;
      matrix.push(row.map(formatCellValue));
    }
  }

  if (matrix.length === 0) {
    return { rawColumns: [], rows: [] };
  }

  const rawColumns = matrix[0].map((col) => col.trim());
  const dataRows = matrix.slice(1).filter((row) =>
    row.some((cell) => cell !== "")
  );

  const rows: Record<string, string>[] = dataRows.map((row) => {
    const record: Record<string, string> = {};
    for (let i = 0; i < rawColumns.length; i++) {
      record[rawColumns[i]] = row[i] ?? "";
    }
    return record;
  });

  return { rawColumns, rows };
}

export function inspectDataset(
  buffer: Buffer,
  extension: ".csv" | ".xlsx"
): {
  columns: string[];
  preview: Record<string, string>[];
  sample_row_count: number;
} {
  let rawColumns: string[];
  let rows: Record<string, string>[];

  try {
    const parsed = readRawHeadersAndRows(buffer, extension, 1000);
    rawColumns = parsed.rawColumns;
    rows = parsed.rows;
  } catch {
    throw new DatasetValidationError(
      "The uploaded file could not be read. Please check that it is a valid CSV or Excel file."
    );
  }

  if (rawColumns.length === 0 || rawColumns.some((col) => !col)) {
    throw new DatasetValidationError(
      "The file is missing one or more column headers in the first row. Add a descriptive header name for every column and re-upload."
    );
  }

  if (
    extension === ".csv" &&
    rawColumns.length === 1 &&
    (rawColumns[0].includes(";") || rawColumns[0].includes("\t"))
  ) {
    throw new DatasetValidationError(
      `Only one combined header column ("${rawColumns[0]}") was detected because the file appears to use semicolons or tabs instead of commas. Re-export the file as a comma-separated UTF-8 CSV or .xlsx workbook.`
    );
  }

  if (rawColumns.length < 3) {
    throw new DatasetValidationError(
      `Found only ${rawColumns.length} column(s) (${rawColumns.join(", ")}). At least 3 separate columns are required for Date, Product/SKU, and Quantity.`
    );
  }

  if (new Set(rawColumns).size !== rawColumns.length) {
    const duplicates = rawColumns.filter(
      (col, idx) => rawColumns.indexOf(col) !== idx
    );
    throw new DatasetValidationError(
      `Duplicate column headers found (${Array.from(new Set(duplicates)).join(", ")}). Rename duplicate headers so every column is unique.`
    );
  }

  if (rows.length === 0) {
    throw new DatasetValidationError(
      "The uploaded file contains column headers but no transaction rows."
    );
  }

  return {
    columns: rawColumns,
    preview: rows.slice(0, 5),
    sample_row_count: rows.length,
  };
}

export function readUploadedDataset(
  buffer: Buffer,
  extension: ".csv" | ".xlsx"
): ParsedDataset {
  let rawColumns: string[];
  let rows: Record<string, string>[];

  try {
    const parsed = readRawHeadersAndRows(buffer, extension);
    rawColumns = parsed.rawColumns;
    rows = parsed.rows;
  } catch {
    throw new DatasetProcessingError("The uploaded file could not be read.");
  }

  if (rawColumns.length === 0 || rows.length === 0) {
    throw new DatasetProcessingError(
      "The uploaded file contains no data rows."
    );
  }

  if (new Set(rawColumns).size !== rawColumns.length) {
    throw new DatasetProcessingError(
      "The uploaded file contains duplicate column names."
    );
  }

  return { columns: rawColumns, rows };
}

function parseDateValue(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject pure numeric values (e.g. quantities or IDs)
  if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }

  // Handle YYYY-MM-DD or YYYY/MM/DD or ISO timestamps
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(
    trimmed
  );
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return date;
    }
    return null;
  }

  // Handle DD/MM/YYYY or MM/DD/YYYY
  const slashMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:\s.*)?$/.exec(
    trimmed
  );
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    let year = Number(slashMatch[3]);
    if (year < 100) year += 2000;

    let month = first;
    let day = second;
    if (first > 12 && second <= 12) {
      day = first;
      month = second;
    }
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return date;
    }
    return null;
  }

  const parsedMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedMs)) {
    const d = new Date(parsedMs);
    return new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    );
  }

  return null;
}

function parseNumericValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function validateDatasetMapping(
  buffer: Buffer,
  extension: ".csv" | ".xlsx",
  dateColumn: string,
  productColumn: string,
  quantityColumn: string
): void {
  const { columns, rows } = readUploadedDataset(buffer, extension);

  const dateCol = dateColumn.trim();
  const productCol = productColumn.trim();
  const quantityCol = quantityColumn.trim();

  if (new Set([dateCol, productCol, quantityCol]).size !== 3) {
    throw new DatasetProcessingError(
      "Date, product, and quantity must use different columns."
    );
  }

  const missingColumns = [dateCol, productCol, quantityCol].filter(
    (col) => !columns.includes(col)
  );
  if (missingColumns.length > 0) {
    throw new DatasetProcessingError(
      `Mapped column(s) not found in file (${missingColumns.join(", ")}). Re-select columns from the available headers.`
    );
  }

  const nonEmptyDates = rows
    .map((r) => (r[dateCol] ?? "").trim())
    .filter((v) => v !== "");
  if (nonEmptyDates.length === 0) {
    throw new DatasetProcessingError(
      `The "${dateCol}" column contains no values. Choose a column with transaction dates.`
    );
  }

  const numericDateCount = nonEmptyDates.filter(
    (v) => parseNumericValue(v) !== null
  ).length;
  if (numericDateCount / nonEmptyDates.length >= 0.8) {
    throw new DatasetProcessingError(
      `The "${dateCol}" column contains numeric values (such as "${nonEmptyDates[0]}") instead of dates. Select a calendar date column like YYYY-MM-DD or MM/DD/YYYY.`
    );
  }

  const invalidDateSamples = nonEmptyDates.filter(
    (v) => parseDateValue(v) === null
  );
  const validDateCount = nonEmptyDates.length - invalidDateSamples.length;
  if (validDateCount / nonEmptyDates.length < 0.8) {
    throw new DatasetProcessingError(
      `Only ${validDateCount} of ${nonEmptyDates.length} values in "${dateCol}" could be parsed as dates (unrecognized example: "${invalidDateSamples[0]}"). Use a standard date format such as YYYY-MM-DD or MM/DD/YYYY.`
    );
  }

  const nonEmptyProducts = rows
    .map((r) => (r[productCol] ?? "").trim())
    .filter((v) => v !== "");
  if (nonEmptyProducts.length === 0) {
    throw new DatasetProcessingError(
      `The "${productCol}" column contains no product codes. Choose a column with SKU or item identifiers.`
    );
  }

  const productDateCount = nonEmptyProducts.filter(
    (v) => parseDateValue(v) !== null
  ).length;
  if (productDateCount / nonEmptyProducts.length >= 0.8) {
    throw new DatasetProcessingError(
      `The "${productCol}" column appears to contain dates (such as "${nonEmptyProducts[0]}"). Select a column with product codes or SKU identifiers.`
    );
  }

  const nonEmptyQuantities = rows
    .map((r) => (r[quantityCol] ?? "").trim())
    .filter((v) => v !== "");
  if (nonEmptyQuantities.length === 0) {
    throw new DatasetProcessingError(
      `The "${quantityCol}" column contains no unit values. Choose a numeric quantity column.`
    );
  }

  const invalidQuantitySamples = nonEmptyQuantities.filter(
    (v) => parseNumericValue(v) === null
  );
  const validQuantityCount =
    nonEmptyQuantities.length - invalidQuantitySamples.length;
  if (validQuantityCount / nonEmptyQuantities.length < 0.8) {
    throw new DatasetProcessingError(
      `The "${quantityCol}" column has non-numeric values in ${invalidQuantitySamples.length} of ${nonEmptyQuantities.length} rows (for example, "${invalidQuantitySamples[0]}"). Choose a column containing plain unit numbers without currency symbols or text.`
    );
  }
}

function getWeekEndingSunday(date: Date): string {
  const day = date.getUTCDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const daysUntilSunday = day === 0 ? 0 : 7 - day;
  const sunday = new Date(
    date.getTime() + daysUntilSunday * 24 * 60 * 60 * 1000
  );
  return sunday.toISOString().slice(0, 10);
}

export function processUploadedDataset(
  buffer: Buffer,
  extension: ".csv" | ".xlsx",
  dateColumn: string,
  productColumn: string,
  quantityColumn: string
): {
  weekly_sales: WeeklySaleRecord[];
  cleaning_report: Record<string, number>;
} {
  const { columns, rows } = readUploadedDataset(buffer, extension);

  const dateCol = dateColumn.trim();
  const productCol = productColumn.trim();
  const quantityCol = quantityColumn.trim();

  const missingColumns = [dateCol, productCol, quantityCol].filter(
    (col) => !columns.includes(col)
  );
  if (missingColumns.length > 0) {
    throw new DatasetProcessingError(
      `Mapped column(s) were not found in the file (${missingColumns.join(", ")}). Save an updated column mapping and try again.`
    );
  }

  let missingDates = 0;
  let invalidDates = 0;
  let missingProducts = 0;
  let missingQuantities = 0;
  let invalidQuantities = 0;
  let nonpositiveQuantities = 0;
  let removedRows = 0;
  let retainedRows = 0;

  // Map<StockCode, Map<WeekEndingSunday, UnitsSold>>
  const productWeeklyTotals = new Map<string, Map<string, number>>();

  for (const row of rows) {
    const rawDate = (row[dateCol] ?? "").trim();
    const rawProduct = (row[productCol] ?? "").trim();
    const rawQuantity = (row[quantityCol] ?? "").trim();

    let exclude = false;

    const parsedDate = rawDate ? parseDateValue(rawDate) : null;
    if (!rawDate) {
      missingDates++;
      exclude = true;
    } else if (!parsedDate) {
      invalidDates++;
      exclude = true;
    }

    if (!rawProduct) {
      missingProducts++;
      exclude = true;
    }

    const parsedQuantity = rawQuantity ? parseNumericValue(rawQuantity) : null;
    if (!rawQuantity) {
      missingQuantities++;
      exclude = true;
    } else if (parsedQuantity === null) {
      invalidQuantities++;
      exclude = true;
    } else if (parsedQuantity <= 0) {
      nonpositiveQuantities++;
      exclude = true;
    }

    if (exclude || !parsedDate || parsedQuantity === null) {
      removedRows++;
      continue;
    }

    retainedRows++;
    const weekEnding = getWeekEndingSunday(parsedDate);

    let weekMap = productWeeklyTotals.get(rawProduct);
    if (!weekMap) {
      weekMap = new Map<string, number>();
      productWeeklyTotals.set(rawProduct, weekMap);
    }

    weekMap.set(weekEnding, (weekMap.get(weekEnding) ?? 0) + parsedQuantity);
  }

  if (retainedRows === 0) {
    const reasons: string[] = [];
    if (invalidDates > 0) reasons.push(`${invalidDates} unrecognized date(s)`);
    if (missingDates > 0) reasons.push(`${missingDates} missing date(s)`);
    if (missingProducts > 0) reasons.push(`${missingProducts} missing product code(s)`);
    if (invalidQuantities > 0) reasons.push(`${invalidQuantities} non-numeric quantity value(s)`);
    if (nonpositiveQuantities > 0) reasons.push(`${nonpositiveQuantities} zero or negative quantity row(s)`);
    const summary =
      reasons.length > 0
        ? ` Excluded rows included: ${reasons.join(", ")}.`
        : "";
    throw new DatasetProcessingError(
      `No valid positive-demand rows remained after cleaning ${rows.length} row(s).${summary} Verify your column mapping or source file.`
    );
  }

  // Fill missing weeks with 0 for each product between its min and max week
  const weeklySales: WeeklySaleRecord[] = [];
  const sortedProducts = Array.from(productWeeklyTotals.keys()).sort();

  for (const stockCode of sortedProducts) {
    const weekMap = productWeeklyTotals.get(stockCode)!;
    const weeks = Array.from(weekMap.keys()).sort();
    const minDate = new Date(`${weeks[0]}T00:00:00Z`);
    const maxDate = new Date(`${weeks[weeks.length - 1]}T00:00:00Z`);

    for (
      let ms = minDate.getTime();
      ms <= maxDate.getTime();
      ms += 7 * 24 * 60 * 60 * 1000
    ) {
      const weekStr = new Date(ms).toISOString().slice(0, 10);
      weeklySales.push({
        InvoiceDate: weekStr,
        StockCode: stockCode,
        UnitsSold: weekMap.get(weekStr) ?? 0,
      });
    }
  }

  const cleaning_report = {
    total_rows: rows.length,
    missing_dates: missingDates,
    invalid_dates: invalidDates,
    missing_products: missingProducts,
    missing_quantities: missingQuantities,
    invalid_quantities: invalidQuantities,
    nonpositive_quantities: nonpositiveQuantities,
    removed_rows: removedRows,
    retained_rows: retainedRows,
  };

  return {
    weekly_sales: weeklySales,
    cleaning_report,
  };
}
