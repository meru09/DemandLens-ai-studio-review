import { NextResponse } from "next/server";
import {
  jsonError,
  loadBusinessProcessedSales,
  requireBusinessAccess,
} from "@/lib/server/auth-middleware";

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

  const productHistory = loaded.sales
    .filter((row) => row.StockCode === decodedStockCode)
    .sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate));

  if (productHistory.length === 0) {
    return jsonError("Product not found in this dataset.", 404);
  }

  return NextResponse.json({
    business_id: access.business.id,
    dataset_id: loaded.datasetId,
    stock_code: decodedStockCode,
    total_weeks: productHistory.length,
    history: productHistory.map((row) => ({
      week_ending: row.InvoiceDate,
      units_sold: row.UnitsSold,
    })),
  });
}
