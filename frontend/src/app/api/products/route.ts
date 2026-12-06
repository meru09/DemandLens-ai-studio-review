import { NextResponse } from "next/server";
import { getStore } from "@/lib/server/store";

export async function GET() {
  const store = getStore();
  const products = Array.from(
    new Set(store.sampleWeeklySales.map((s) => s.StockCode))
  ).sort();

  return NextResponse.json({
    total_products: products.length,
    products: products.slice(0, 10),
  });
}
