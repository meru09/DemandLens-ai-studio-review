import { fetchAuthenticatedJson } from "@/lib/api";
import type {
  AiInsightResponse,
  BusinessProductsResponse,
  BusinessSalesHistoryResponse,
  ForecastHorizonResponse,
  ProductForecastEvaluationResponse,
  ProductHistoryResponse,
} from "@/types/api";

export function normalizeBusinessHistory(
  response: BusinessSalesHistoryResponse
): ProductHistoryResponse {
  return {
    stock_code: response.stock_code,
    total_weeks: response.total_weeks,
    history: response.history.map((point) => ({
      InvoiceDate: point.week_ending,
      UnitsSold: point.units_sold,
    })),
  };
}

export async function fetchBusinessProducts(
  businessId: number,
  datasetId: number,
  token: string,
  signal?: AbortSignal
): Promise<BusinessProductsResponse> {
  return fetchAuthenticatedJson<BusinessProductsResponse>(
    `/businesses/${businessId}/datasets/${datasetId}/products`,
    token,
    { signal }
  );
}

export async function fetchBusinessProductHistory(
  businessId: number,
  datasetId: number,
  stockCode: string,
  token: string,
  signal?: AbortSignal
): Promise<ProductHistoryResponse> {
  const encoded = encodeURIComponent(stockCode);
  const raw = await fetchAuthenticatedJson<BusinessSalesHistoryResponse>(
    `/businesses/${businessId}/datasets/${datasetId}/products/${encoded}/history`,
    token,
    { signal }
  );
  return normalizeBusinessHistory(raw);
}

export async function fetchBusinessProductForecast(
  businessId: number,
  datasetId: number,
  stockCode: string,
  token: string,
  horizon: 1 | 2 | 3 = 3,
  signal?: AbortSignal
): Promise<ForecastHorizonResponse> {
  const encoded = encodeURIComponent(stockCode);
  return fetchAuthenticatedJson<ForecastHorizonResponse>(
    `/businesses/${businessId}/datasets/${datasetId}/products/${encoded}/forecasts?horizon=${horizon}`,
    token,
    { signal }
  );
}

export async function fetchBusinessProductEvaluation(
  businessId: number,
  datasetId: number,
  stockCode: string,
  token: string,
  signal?: AbortSignal
): Promise<ProductForecastEvaluationResponse> {
  const encoded = encodeURIComponent(stockCode);
  return fetchAuthenticatedJson<ProductForecastEvaluationResponse>(
    `/businesses/${businessId}/datasets/${datasetId}/products/${encoded}/evaluation`,
    token,
    { signal }
  );
}

export async function fetchBusinessProductAiInsight(
  businessId: number,
  datasetId: number,
  stockCode: string,
  token: string,
  signal?: AbortSignal
): Promise<AiInsightResponse> {
  return fetchAuthenticatedJson<AiInsightResponse>("/ai/insights", token, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      business_id: businessId,
      dataset_id: datasetId,
      stock_code: stockCode,
    }),
    signal,
  });
}
