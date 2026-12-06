import { NextResponse } from "next/server";
import { getStore } from "@/lib/server/store";

export async function GET() {
  const store = getStore();
  const sales = store.sampleWeeklySales;

  const weekDates = Array.from(new Set(sales.map((s) => s.InvoiceDate))).sort();
  const totalUnitsSold = Math.round(
    sales.reduce((sum, s) => sum + s.UnitsSold, 0)
  );
  const totalProducts = new Set(sales.map((s) => s.StockCode)).size;
  const averageUnitsPerWeek =
    weekDates.length > 0 ? totalUnitsSold / weekDates.length : 0;

  return NextResponse.json({
    dataset_start: weekDates[0] ?? "",
    dataset_end: weekDates[weekDates.length - 1] ?? "",
    weeks: weekDates.length,
    total_units_sold: totalUnitsSold,
    total_products: totalProducts,
    total_transactions: store.sampleTransactionsCount,
    average_units_per_week: averageUnitsPerWeek,
  });
}
