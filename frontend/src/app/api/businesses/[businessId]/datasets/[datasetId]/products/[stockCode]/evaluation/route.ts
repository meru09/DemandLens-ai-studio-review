import { NextResponse } from "next/server";
import {
  jsonError,
  loadBusinessProcessedSales,
  requireBusinessAccess,
} from "@/lib/server/auth-middleware";
import { evaluateProductForecast } from "@/lib/server/forecast";

export async function GET(
  request: Request,
  context: {
    params: Promise<{
      businessId: string;
      datasetId: string;
      stockCode: string;
    }>;
  }
) {
  const { businessId, datasetId, stockCode } = await context.params;
  const decodedStockCode = decodeURIComponent(stockCode);

  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  const loaded = loadBusinessProcessedSales(access.business.id, datasetId);
  if ("error" in loaded) {
    return loaded.error;
  }

  try {
    return NextResponse.json(
      evaluateProductForecast(loaded.sales, decodedStockCode)
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to evaluate product.";
    return jsonError(message, message === "Product not found." ? 404 : 422);
  }
}
