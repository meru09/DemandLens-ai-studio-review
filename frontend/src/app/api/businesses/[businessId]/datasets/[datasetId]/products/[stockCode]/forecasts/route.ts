import { NextResponse } from "next/server";
import {
  jsonError,
  loadBusinessProcessedSales,
  requireBusinessAccess,
} from "@/lib/server/auth-middleware";
import { forecastProductHorizon } from "@/lib/server/forecast";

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

  const url = new URL(request.url);
  const horizonParam = url.searchParams.get("horizon");
  const horizon = horizonParam ? Number(horizonParam) : 3;

  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 3) {
    return jsonError("Forecast horizon must be between 1 and 3 weeks.", 422);
  }

  try {
    return NextResponse.json(
      forecastProductHorizon(loaded.sales, decodedStockCode, horizon)
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to forecast product.";
    return jsonError(message, message === "Product not found." ? 404 : 422);
  }
}
