import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/server/auth-middleware";
import { getStore } from "@/lib/server/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string }> }
) {
  const { businessId } = await context.params;
  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  const store = getStore();
  const datasets = store.datasets
    .filter((d) => d.business_id === access.business.id)
    .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at))
    .map((d) => ({
      dataset_id: d.id,
      original_filename: d.original_filename,
      status: d.status,
      uploaded_at: d.uploaded_at,
    }));

  return NextResponse.json(datasets);
}
