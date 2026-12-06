import { NextResponse } from "next/server";
import { jsonError, requireBusinessAccess } from "@/lib/server/auth-middleware";
import { getStore, saveStore } from "@/lib/server/store";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ businessId: string; datasetId: string }> }
) {
  const { businessId, datasetId } = await context.params;
  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  const parsedDatasetId = Number(datasetId);
  if (!Number.isInteger(parsedDatasetId) || parsedDatasetId <= 0) {
    return jsonError("Invalid dataset ID.", 400);
  }

  const store = getStore();
  const datasetIndex = store.datasets.findIndex(
    (d) => d.id === parsedDatasetId && d.business_id === access.business.id
  );

  if (datasetIndex === -1) {
    return jsonError("Dataset not found.", 404);
  }

  store.datasets.splice(datasetIndex, 1);
  store.processings = store.processings.filter(
    (p) =>
      !(p.dataset_id === parsedDatasetId && p.business_id === access.business.id)
  );
  saveStore(store);

  return NextResponse.json({
    deleted: true,
    dataset_id: parsedDatasetId,
    business_id: access.business.id,
  });
}
