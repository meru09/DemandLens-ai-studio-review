import { NextResponse } from "next/server";
import { jsonError, requireBusinessAccess } from "@/lib/server/auth-middleware";
import {
  DatasetValidationError,
  inspectDataset,
} from "@/lib/server/dataset-utils";
import { getStore } from "@/lib/server/store";

export async function GET(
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

  try {
    const inspection = inspectDataset(dataset.buffer, dataset.extension);
    return NextResponse.json({
      dataset_id: dataset.id,
      business_id: access.business.id,
      original_filename: dataset.original_filename,
      columns: inspection.columns,
      preview: inspection.preview,
      sample_row_count: inspection.sample_row_count,
    });
  } catch (err) {
    if (err instanceof DatasetValidationError) {
      return jsonError(err.message, 400);
    }
    return jsonError("Failed to inspect dataset.", 400);
  }
}
