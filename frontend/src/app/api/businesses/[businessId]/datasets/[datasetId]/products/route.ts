import { NextResponse } from "next/server";
import {
  loadBusinessProcessedSales,
  requireBusinessAccess,
} from "@/lib/server/auth-middleware";

export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string; datasetId: string }> }
) {
  const { businessId, datasetId } = await context.params;
  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  const loaded = loadBusinessProcessedSales(access.business.id, datasetId);
  if ("error" in loaded) {
    return loaded.error;
  }

  const products = Array.from(
    new Set(loaded.sales.map((s) => s.StockCode).filter(Boolean))
  ).sort();

  return NextResponse.json({
    business_id: access.business.id,
    dataset_id: loaded.datasetId,
    total_products: products.length,
    products,
  });
}
