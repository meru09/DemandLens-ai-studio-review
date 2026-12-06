import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/auth-middleware";
import { getStore } from "@/lib/server/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ stockCode: string }> }
) {
  const { stockCode } = await context.params;
  const decodedStockCode = decodeURIComponent(stockCode);

  const store = getStore();
  const productSales = store.sampleWeeklySales
    .filter((s) => s.StockCode === decodedStockCode)
    .sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate));

  if (productSales.length === 0) {
    return jsonError(`Product '${decodedStockCode}' not found`, 404);
  }

  return NextResponse.json({
    stock_code: decodedStockCode,
    total_weeks: productSales.length,
    history: productSales.map((s) => ({
      InvoiceDate: s.InvoiceDate,
      UnitsSold: s.UnitsSold,
    })),
  });
}
