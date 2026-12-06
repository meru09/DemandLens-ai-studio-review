import { NextResponse } from "next/server";
import { jsonError, requireBusinessAccess } from "@/lib/server/auth-middleware";
import {
  DatasetProcessingError,
  processUploadedDataset,
} from "@/lib/server/dataset-utils";
import { getStore, saveStore } from "@/lib/server/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ businessId: string; datasetId: string }> }
) {
  const { businessId, datasetId } = await context.params;
  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  const parsedDatasetId = Number(datasetId);
  const store = getStore();
  const dataset = store.datasets.find(
    (d) => d.id === parsedDatasetId && d.business_id === access.business.id
  );

  if (!dataset) {
    return jsonError("Dataset not found.", 404);
  }

  if (
    !dataset.date_column ||
    !dataset.product_column ||
    !dataset.quantity_column
  ) {
    return jsonError(
      "Map the date, product, and quantity columns first.",
      400
    );
  }

  let result;
  try {
    result = processUploadedDataset(
      dataset.buffer,
      dataset.extension,
      dataset.date_column,
      dataset.product_column,
      dataset.quantity_column
    );
  } catch (err) {
    if (err instanceof DatasetProcessingError) {
      return jsonError(err.message, 400);
    }
    return jsonError("Failed to process dataset.", 400);
  }

  const report = result.cleaning_report;
  const existingProcessing = store.processings.find(
    (p) => p.dataset_id === dataset.id
  );

  if (!existingProcessing) {
    store.processings.push({
      id: store.nextProcessingId++,
      dataset_id: dataset.id,
      business_id: access.business.id,
      cleaning_report: report,
      retained_rows: report.retained_rows,
      weekly_sales: result.weekly_sales,
      created_at: new Date().toISOString(),
    });
  } else {
    existingProcessing.cleaning_report = report;
    existingProcessing.retained_rows = report.retained_rows;
    existingProcessing.weekly_sales = result.weekly_sales;
  }

  dataset.status = "processed";
  dataset.row_count = report.retained_rows;
  saveStore(store);

  return NextResponse.json({
    dataset_id: dataset.id,
    business_id: access.business.id,
    status: dataset.status,
    total_rows: report.total_rows,
    retained_rows: report.retained_rows,
    removed_rows: report.removed_rows,
    cleaning_report: report,
  });
}
