import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/auth-middleware";
import { getStore } from "@/lib/server/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawQuery = url.searchParams.get("q") ?? "";
  const query = rawQuery.trim();

  if (!query || query.length > 64) {
    return jsonError("Search query must not be empty.", 422);
  }

  const limitParam = url.searchParams.get("limit");
  const offsetParam = url.searchParams.get("offset");
  const limit = limitParam ? Number(limitParam) : 10;
  const offset = offsetParam ? Number(offsetParam) : 0;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return jsonError("limit must be between 1 and 100.", 422);
  }

  if (!Number.isInteger(offset) || offset < 0) {
    return jsonError("offset must be >= 0.", 422);
  }

  const store = getStore();
  const products = Array.from(
    new Set(store.sampleWeeklySales.map((s) => s.StockCode).filter(Boolean))
  ).sort();

  const lowered = query.toLowerCase();
  const matches = products.filter((p) => p.toLowerCase().includes(lowered));

  return NextResponse.json({
    query,
    total_matches: matches.length,
    products: matches.slice(offset, offset + limit),
  });
}
