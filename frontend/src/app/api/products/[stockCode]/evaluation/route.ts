import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/auth-middleware";
import { evaluateProductForecast } from "@/lib/server/forecast";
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
      evaluateProductForecast(store.sampleWeeklySales, decodedStockCode)
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to evaluate product.";
    return jsonError(message, message === "Product not found." ? 404 : 422);
  }
}
