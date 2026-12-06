import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import {
  jsonError,
  loadBusinessProcessedSales,
  requireBusinessAccess,
} from "@/lib/server/auth-middleware";
import {
  evaluateProductForecast,
  forecastProductHorizon,
} from "@/lib/server/forecast";

const MODEL_NAME = "gemini-4-hydrogen";

type InsightRequestBody = {
  business_id?: unknown;
  dataset_id?: unknown;
  stock_code?: unknown;
};

type ParsedBrief = {
  summary?: unknown;
  keyDrivers?: unknown;
  inventoryActions?: unknown;
  riskWatchout?: unknown;
};

export async function POST(request: Request) {
  let body: InsightRequestBody;
  try {
    body = (await request.json()) as InsightRequestBody;
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const rawBusinessId = body.business_id;
  const rawDatasetId = body.dataset_id;
  const rawStockCode = body.stock_code;

  if (
    rawBusinessId === undefined ||
    rawBusinessId === null ||
    rawDatasetId === undefined ||
    rawDatasetId === null ||
    typeof rawStockCode !== "string" ||
    !rawStockCode.trim()
  ) {
    return jsonError(
      "business_id, dataset_id, and stock_code are required.",
      422
    );
  }

  const stockCode = rawStockCode.trim();

  const access = requireBusinessAccess(request, String(rawBusinessId));
  if ("error" in access) {
    return access.error;
  }

  const loaded = loadBusinessProcessedSales(
    access.business.id,
    String(rawDatasetId)
  );
  if ("error" in loaded) {
    return loaded.error;
  }

  const productHistory = loaded.sales
    .filter((row) => row.StockCode === stockCode)
    .sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate));

  if (productHistory.length === 0) {
    return jsonError("Product not found in this dataset.", 404);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonError(
      "Gemini AI insights are unavailable because GEMINI_API_KEY is not configured on the server. All deterministic analytics and forecasts remain available.",
      503
    );
  }

  // Gather verified observed metrics, forecasts, and backtests from existing logic.
  const totalWeeks = productHistory.length;
  const totalUnits = productHistory.reduce((sum, r) => sum + r.UnitsSold, 0);
  const avgWeeklyUnits = totalUnits / totalWeeks;
  const latestWeek = productHistory[productHistory.length - 1];
  const peakWeek = productHistory.reduce((max, row) =>
    row.UnitsSold > max.UnitsSold ? row : max
  );
  const lowWeek = productHistory.reduce((min, row) =>
    row.UnitsSold < min.UnitsSold ? row : min
  );

  const recent12 = productHistory.slice(-12);
  const prior12 = productHistory.slice(-24, -12);
  const recent12Units = recent12.reduce((sum, r) => sum + r.UnitsSold, 0);
  const prior12Units = prior12.reduce((sum, r) => sum + r.UnitsSold, 0);
  const trend12Pct =
    recent12.length === 12 && prior12.length === 12 && prior12Units > 0
      ? Number((((recent12Units - prior12Units) / prior12Units) * 100).toFixed(1))
      : null;

  let forecastSummary: unknown = "Unavailable (requires at least 3 weeks of history)";
  try {
    forecastSummary = forecastProductHorizon(loaded.sales, stockCode, 3);
  } catch {
    // Keep graceful fallback string in prompt context.
  }

  let evaluationSummary: unknown = "Unavailable (insufficient held-out history)";
  try {
    evaluationSummary = evaluateProductForecast(loaded.sales, stockCode);
  } catch {
    // Keep graceful fallback string in prompt context.
  }

  const promptContext = {
    businessName: access.business.business_name,
    stockCode,
    observedSummary: {
      totalWeeks,
      totalUnitsSold: totalUnits,
      averageWeeklyUnits: Number(avgWeeklyUnits.toFixed(2)),
      firstWeek: productHistory[0].InvoiceDate,
      latestWeek: latestWeek.InvoiceDate,
      latestWeekUnits: latestWeek.UnitsSold,
      peakWeek: { date: peakWeek.InvoiceDate, units: peakWeek.UnitsSold },
      lowWeek: { date: lowWeek.InvoiceDate, units: lowWeek.UnitsSold },
      last12WeeksUnits: recent12Units,
      prior12WeeksUnits: prior12.length === 12 ? prior12Units : null,
      trend12WeeksPercent: trend12Pct,
      last8ObservedWeeks: productHistory.slice(-8).map((r) => ({
        week: r.InvoiceDate,
        units: r.UnitsSold,
      })),
    },
    threeWeekForecast: forecastSummary,
    rollingOriginEvaluation: evaluationSummary,
  };

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Analyze this retail SKU's verified demand metrics and explain what they mean for the business:\n\n${JSON.stringify(
        promptContext,
        null,
        2
      )}`,
      config: {
        systemInstruction:
          "You are a senior retail demand analyst inside DemandLens. " +
          "Your job is strictly to explain the verified historical demand metrics, existing recursive 3-week moving average forecast values, and rolling-origin evaluation errors (MAE and RMSE vs naive baseline) provided in the prompt. " +
          "NEVER invent, extrapolate, or fabricate any numerical forecasts or sales figures not present in the supplied JSON. " +
          "Return concise, plain-language executive takeaways grounded directly in the supplied numbers.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description:
                "A concise 2-3 sentence executive summary interpreting the SKU's demand trajectory and 3-week forecast.",
            },
            keyDrivers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                "2 to 3 concise observations grounded in the supplied history, trend, and evaluation metrics.",
            },
            inventoryActions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                "2 to 3 practical replenishment or planning recommendations grounded in the supplied 3-week forecast and MAE error range.",
            },
            riskWatchout: {
              type: Type.STRING,
              description:
                "One concise watchout noting demand volatility, short history, or forecast error bounds relative to the naive baseline.",
            },
          },
          required: [
            "summary",
            "keyDrivers",
            "inventoryActions",
            "riskWatchout",
          ],
        },
      },
    });

    const rawText = (response.text ?? "").trim();
    if (!rawText) {
      return jsonError(
        "Gemini returned an empty response. Please try again.",
        502
      );
    }

    let parsed: ParsedBrief;
    try {
      parsed = JSON.parse(rawText) as ParsedBrief;
    } catch {
      return jsonError(
        "Gemini returned an unreadable insight format. Please try again.",
        502
      );
    }

    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : null;
    const keyDrivers = Array.isArray(parsed.keyDrivers)
      ? parsed.keyDrivers.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
    const inventoryActions = Array.isArray(parsed.inventoryActions)
      ? parsed.inventoryActions.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
    const riskWatchout =
      typeof parsed.riskWatchout === "string" && parsed.riskWatchout.trim()
        ? parsed.riskWatchout.trim()
        : "";

    if (!summary) {
      return jsonError(
        "Gemini returned an incomplete brief. Please try again.",
        502
      );
    }

    return NextResponse.json({
      business_id: access.business.id,
      dataset_id: loaded.datasetId,
      stock_code: stockCode,
      model: MODEL_NAME,
      brief: {
        summary,
        keyDrivers,
        inventoryActions,
        riskWatchout,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate Gemini insight.";
    const status = message.toLowerCase().includes("quota") ||
      message.toLowerCase().includes("resource_exhausted")
      ? 429
      : message.toLowerCase().includes("api key") ||
          message.toLowerCase().includes("permission_denied")
        ? 403
        : 502;

    return jsonError(`Unable to generate AI insight: ${message}`, status);
  }
}
