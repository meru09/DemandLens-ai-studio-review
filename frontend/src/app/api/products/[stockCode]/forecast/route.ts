import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/auth-middleware";
import { forecastProduct } from "@/lib/server/forecast";
import { getStore } from "@/lib/server/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ stockCode: string }> }
) {
  const { stockCode } = await context.params;
  const decodedStockCode = decodeURIComponent(stockCode);
  const store = getStore();

  try {
    return NextResponse.json(
      forecastProduct(store.sampleWeeklySales, decodedStockCode)
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to forecast product.";
    return jsonError(message, message === "Product not found." ? 404 : 422);
  }
}
