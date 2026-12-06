import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/auth-middleware";
import { forecastProductHorizon } from "@/lib/server/forecast";
import { getStore } from "@/lib/server/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ stockCode: string }> }
) {
  const { stockCode } = await context.params;
  const decodedStockCode = decodeURIComponent(stockCode);

  const url = new URL(request.url);
  const horizonParam = url.searchParams.get("horizon");
  const horizon = horizonParam ? Number(horizonParam) : 3;

  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 3) {
    return jsonError("Forecast horizon must be between 1 and 3 weeks.", 422);
  }

  const store = getStore();
  try {
    return NextResponse.json(
      forecastProductHorizon(store.sampleWeeklySales, decodedStockCode, horizon)
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to forecast product.";
    return jsonError(message, message === "Product not found." ? 404 : 422);
  }
}
