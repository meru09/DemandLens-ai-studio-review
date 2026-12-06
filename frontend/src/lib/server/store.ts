import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { hashPassword } from "./security";

export interface UserRecord {
  id: number;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface BusinessRecord {
  id: number;
  business_name: string;
  created_at: string;
}

export interface BusinessMemberRecord {
  business_id: number;
  user_id: number;
  role: "owner" | "member";
}

export interface DatasetRecord {
  id: number;
  business_id: number;
  original_filename: string;
  extension: ".csv" | ".xlsx";
  buffer: Buffer;
  status: string;
  row_count: number | null;
  date_column: string | null;
  product_column: string | null;
  quantity_column: string | null;
  error_message?: string | null;
  uploaded_at: string;
}

export interface WeeklySaleRecord {
  InvoiceDate: string;
  StockCode: string;
  UnitsSold: number;
}

export interface DatasetProcessingRecord {
  id: number;
  dataset_id: number;
  business_id: number;
  cleaning_report: Record<string, unknown>;
  retained_rows: number;
  weekly_sales: WeeklySaleRecord[];
  created_at: string;
}

export interface DemandLensStore {
  nextUserId: number;
  nextBusinessId: number;
  nextDatasetId: number;
  nextProcessingId: number;
  users: UserRecord[];
  businesses: BusinessRecord[];
  memberships: BusinessMemberRecord[];
  datasets: DatasetRecord[];
  processings: DatasetProcessingRecord[];
  sampleWeeklySales: WeeklySaleRecord[];
  sampleTransactionsCount: number;
}

type SerializedDatasetRecord = Omit<DatasetRecord, "buffer"> & {
  buffer_base64: string;
};

type SerializedDemandLensStore = Omit<DemandLensStore, "datasets"> & {
  datasets: SerializedDatasetRecord[];
};

const STORE_DIR_PATH = path.resolve(process.cwd(), ".data");
const STORE_FILE_PATH = path.join(STORE_DIR_PATH, "demandlens-store.json");

function generateSampleWeeklySales(): WeeklySaleRecord[] {
  const skus = [
    { code: "85123A", base: 42, amp: 14, trend: 0.25 },
    { code: "22423", base: 28, amp: 9, trend: 0.12 },
    { code: "85099B", base: 65, amp: 18, trend: 0.35 },
    { code: "47566", base: 19, amp: 6, trend: -0.05 },
    { code: "20725", base: 34, amp: 11, trend: 0.18 },
    { code: "84879", base: 51, amp: 15, trend: 0.2 },
    { code: "22197", base: 24, amp: 8, trend: 0.08 },
    { code: "21212", base: 31, amp: 10, trend: 0.14 },
  ];

  const rows: WeeklySaleRecord[] = [];
  const start = new Date(Date.UTC(2024, 0, 7)); // Sunday
  const numWeeks = 52;

  for (let skuIdx = 0; skuIdx < skus.length; skuIdx++) {
    const sku = skus[skuIdx];
    for (let w = 0; w < numWeeks; w++) {
      const date = new Date(start.getTime() + w * 7 * 24 * 60 * 60 * 1000);
      const isoDate = date.toISOString().slice(0, 10);
      const seasonal = Math.sin(((w + skuIdx * 2) / 13) * Math.PI) * sku.amp;
      const units = Math.max(
        0,
        Math.round(sku.base + seasonal + w * sku.trend)
      );
      rows.push({
        InvoiceDate: isoDate,
        StockCode: sku.code,
        UnitsSold: units,
      });
    }
  }

  return rows;
}

function createInitialStore(): DemandLensStore {
  const now = new Date().toISOString();
  const sampleSales = generateSampleWeeklySales();

  const demoUser: UserRecord = {
    id: 1,
    email: "demo@demandlens.app",
    password_hash: hashPassword("demandlens123"),
    created_at: now,
  };

  const demoBusiness: BusinessRecord = {
    id: 1,
    business_name: "DemandLens Retail Demo",
    created_at: now,
  };

  const demoMembership: BusinessMemberRecord = {
    business_id: 1,
    user_id: 1,
    role: "owner",
  };

  // Build a downloadable/inspectable sample CSV for the seeded dataset.
  const csvLines = ["InvoiceDate,StockCode,Quantity"];
  for (const row of sampleSales) {
    csvLines.push(`${row.InvoiceDate},${row.StockCode},${row.UnitsSold}`);
  }
  const sampleCsvBuffer = Buffer.from(csvLines.join("\n"), "utf-8");

  const demoDataset: DatasetRecord = {
    id: 1,
    business_id: 1,
    original_filename: "sample_retail_sales.csv",
    extension: ".csv",
    buffer: sampleCsvBuffer,
    status: "processed",
    row_count: sampleSales.length,
    date_column: "InvoiceDate",
    product_column: "StockCode",
    quantity_column: "Quantity",
    error_message: null,
    uploaded_at: now,
  };

  const demoProcessing: DatasetProcessingRecord = {
    id: 1,
    dataset_id: 1,
    business_id: 1,
    cleaning_report: {
      total_rows: sampleSales.length,
      missing_dates: 0,
      invalid_dates: 0,
      missing_products: 0,
      missing_quantities: 0,
      invalid_quantities: 0,
      nonpositive_quantities: 0,
      removed_rows: 0,
      retained_rows: sampleSales.length,
    },
    retained_rows: sampleSales.length,
    weekly_sales: sampleSales,
    created_at: now,
  };

  return {
    nextUserId: 2,
    nextBusinessId: 2,
    nextDatasetId: 2,
    nextProcessingId: 2,
    users: [demoUser],
    businesses: [demoBusiness],
    memberships: [demoMembership],
    datasets: [demoDataset],
    processings: [demoProcessing],
    sampleWeeklySales: sampleSales,
    sampleTransactionsCount: 1840,
  };
}

const globalForStore = globalThis as typeof globalThis & {
  __demandlensStore?: DemandLensStore;
  __demandlensStoreMtimeMs?: number;
};

function deserializeStore(raw: SerializedDemandLensStore): DemandLensStore {
  return {
    ...raw,
    datasets: raw.datasets.map((dataset) => ({
      id: dataset.id,
      business_id: dataset.business_id,
      original_filename: dataset.original_filename,
      extension: dataset.extension,
      buffer: Buffer.from(dataset.buffer_base64, "base64"),
      status: dataset.status,
      row_count: dataset.row_count,
      date_column: dataset.date_column,
      product_column: dataset.product_column,
      quantity_column: dataset.quantity_column,
      error_message: dataset.error_message ?? null,
      uploaded_at: dataset.uploaded_at,
    })),
  };
}

export function saveStore(store?: DemandLensStore): void {
  const target = store ?? globalForStore.__demandlensStore;
  if (!target) return;

  try {
    mkdirSync(STORE_DIR_PATH, { recursive: true });
    const serialized: SerializedDemandLensStore = {
      ...target,
      datasets: target.datasets.map(({ buffer, ...rest }) => ({
        ...rest,
        buffer_base64: buffer.toString("base64"),
      })),
    };
    const tempPath = `${STORE_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tempPath, JSON.stringify(serialized), "utf-8");
    renameSync(tempPath, STORE_FILE_PATH);
    globalForStore.__demandlensStore = target;
    globalForStore.__demandlensStoreMtimeMs = statSync(STORE_FILE_PATH).mtimeMs;
  } catch (err) {
    console.warn("[DemandLens] Could not persist store to disk:", err);
  }
}

export function getStore(): DemandLensStore {
  try {
    if (existsSync(STORE_FILE_PATH)) {
      const mtimeMs = statSync(STORE_FILE_PATH).mtimeMs;
      if (
        !globalForStore.__demandlensStore ||
        globalForStore.__demandlensStoreMtimeMs !== mtimeMs
      ) {
        const raw = JSON.parse(
          readFileSync(STORE_FILE_PATH, "utf-8")
        ) as SerializedDemandLensStore;
        globalForStore.__demandlensStore = deserializeStore(raw);
        globalForStore.__demandlensStoreMtimeMs = mtimeMs;
      }
      return globalForStore.__demandlensStore;
    }
  } catch (err) {
    console.warn("[DemandLens] Failed reading persisted store, using memory:", err);
  }

  if (!globalForStore.__demandlensStore) {
    globalForStore.__demandlensStore = createInitialStore();
    saveStore(globalForStore.__demandlensStore);
  }
  return globalForStore.__demandlensStore;
}
