import { NextResponse } from "next/server";
import { jsonError, requireBusinessAccess } from "@/lib/server/auth-middleware";
import {
  DatasetProcessingError,
  DatasetValidationError,
  inspectDataset,
  validateDatasetMapping,
} from "@/lib/server/dataset-utils";
import { getStore, saveStore } from "@/lib/server/store";

export async function PUT(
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

  let body: {
    date_column?: unknown;
    product_column?: unknown;
    quantity_column?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const dateColumn =
    typeof body.date_column === "string" ? body.date_column.trim() : "";
  const productColumn =
    typeof body.product_column === "string" ? body.product_column.trim() : "";
  const quantityColumn =
    typeof body.quantity_column === "string" ? body.quantity_column.trim() : "";

  if (!dateColumn || !productColumn || !quantityColumn) {
    return jsonError("Column names cannot be empty.", 422);
  }

  if (new Set([dateColumn, productColumn, quantityColumn]).size !== 3) {
    return jsonError(
      "Date, product, and quantity must use different columns.",
      422
    );
  }

  let inspection;
  try {
    inspection = inspectDataset(dataset.buffer, dataset.extension);
  } catch (err) {
    if (err instanceof DatasetValidationError) {
      return jsonError(err.message, 400);
    }
    return jsonError("Failed to inspect dataset.", 400);
  }

  const missingColumns = [dateColumn, productColumn, quantityColumn].filter(
    (col) => !inspection.columns.includes(col)
  );
  if (missingColumns.length > 0) {
    return jsonError(
      `Columns not found in dataset: ${JSON.stringify(missingColumns)}`,
      400
    );
  }

  try {
    validateDatasetMapping(
      dataset.buffer,
      dataset.extension,
      dateColumn,
      productColumn,
      quantityColumn
    );
  } catch (err) {
    if (err instanceof DatasetProcessingError) {
      return jsonError(err.message, 400);
    }
    return jsonError("Invalid column mapping.", 400);
  }

  dataset.date_column = dateColumn;
  dataset.product_column = productColumn;
  dataset.quantity_column = quantityColumn;
  saveStore(store);

  return NextResponse.json({
    dataset_id: dataset.id,
    business_id: dataset.business_id,
    date_column: dataset.date_column,
    product_column: dataset.product_column,
    quantity_column: dataset.quantity_column,
    status: dataset.status,
  });
}
