import type { WeeklySaleRecord } from "./store";

function addWeeks(isoDate: string, weeks: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

function getSortedProductHistory(
  sales: WeeklySaleRecord[],
  stockCode: string
): WeeklySaleRecord[] {
  return sales
    .filter((row) => row.StockCode === stockCode)
    .sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate));
}

export function movingAverageForecastHorizon(
  values: number[],
  horizon: number = 3,
  window: number = 3
): number[] {
  if (horizon < 1) {
    throw new Error("Forecast horizon must be at least 1 week.");
  }
  if (values.length < window) {
    throw new Error(`At least ${window} weeks of sales are required.`);
  }

  const series = [...values];
  const predictions: number[] = [];

  for (let step = 0; step < horizon; step++) {
    const slice = series.slice(-window);
    const avg = slice.reduce((sum, val) => sum + val, 0) / window;
    predictions.push(avg);
    series.push(avg);
  }

  return predictions;
}

export function forecastProduct(
  sales: WeeklySaleRecord[],
  stockCode: string
): {
  stock_code: string;
  forecast_date: string;
  predicted_units: number;
  model: string;
} {
  const history = getSortedProductHistory(sales, stockCode);
  if (history.length === 0) {
    throw new Error("Product not found.");
  }

  const values = history.map((h) => h.UnitsSold);
  const [prediction] = movingAverageForecastHorizon(values, 1, 3);
  const lastWeek = history[history.length - 1].InvoiceDate;

  return {
    stock_code: stockCode,
    forecast_date: addWeeks(lastWeek, 1),
    predicted_units: prediction,
    model: "moving_average_3",
  };
}

export function forecastProductHorizon(
  sales: WeeklySaleRecord[],
  stockCode: string,
  horizon: number = 3
): {
  stock_code: string;
  forecast_origin: string;
  model: string;
  horizon_weeks: number;
  forecasts: { forecast_date: string; predicted_units: number }[];
} {
  if (horizon < 1 || horizon > 3) {
    throw new Error("Forecast horizon must be between 1 and 3 weeks.");
  }

  const history = getSortedProductHistory(sales, stockCode);
  if (history.length === 0) {
    throw new Error("Product not found.");
  }

  const forecastOrigin = history[history.length - 1].InvoiceDate;
  const predictions = movingAverageForecastHorizon(
    history.map((h) => h.UnitsSold),
    horizon,
    3
  );

  return {
    stock_code: stockCode,
    forecast_origin: forecastOrigin,
    model: "moving_average_3_recursive",
    horizon_weeks: horizon,
    forecasts: predictions.map((predicted_units, index) => ({
      forecast_date: addWeeks(forecastOrigin, index + 1),
      predicted_units,
    })),
  };
}

function summarizeErrors(errors: number[]): [number | null, number | null] {
  if (errors.length === 0) {
    return [null, null];
  }

  const mae =
    errors.reduce((sum, err) => sum + Math.abs(err), 0) / errors.length;
  const rmse = Math.sqrt(
    errors.reduce((sum, err) => sum + err * err, 0) / errors.length
  );
  return [mae, rmse];
}

export interface BacktestComparisonPoint {
  week_date: string;
  origin_date: string;
  horizon_weeks: number;
  actual_units: number;
  predicted_units: number;
  naive_units: number;
  error_units: number;
  abs_error: number;
  pct_error: number | null;
}

export function evaluateProductForecast(
  sales: WeeklySaleRecord[],
  stockCode: string,
  maxHorizon: number = 3
): {
  stock_code: string;
  evaluation_method: string;
  metrics: {
    horizon_weeks: number;
    evaluation_origins: number;
    naive_mae: number | null;
    naive_rmse: number | null;
    moving_average_mae: number | null;
    moving_average_rmse: number | null;
  }[];
  comparisons: BacktestComparisonPoint[];
  comparisons_by_horizon: Record<number, BacktestComparisonPoint[]>;
} {
  if (maxHorizon < 1 || maxHorizon > 3) {
    throw new Error("Forecast horizon must be between 1 and 3 weeks.");
  }

  const history = getSortedProductHistory(sales, stockCode);
  if (history.length === 0) {
    throw new Error("Product not found.");
  }

  const values = history.map((h) => h.UnitsSold);
  const trainRatio = 0.8;
  const window = 3;
  const splitIndex = Math.floor(values.length * trainRatio);
  const firstOrigin = Math.max(splitIndex - 1, window - 1);

  const metrics = [];
  const comparisonsByHorizon: Record<number, BacktestComparisonPoint[]> = {};

  for (let horizon = 1; horizon <= maxHorizon; horizon++) {
    const naiveErrors: number[] = [];
    const movingAverageErrors: number[] = [];
    const horizonComparisons: BacktestComparisonPoint[] = [];

    for (let origin = firstOrigin; origin < values.length - horizon; origin++) {
      const originValues = values.slice(0, origin + 1);
      const actual = values[origin + horizon];
      const targetWeek = history[origin + horizon];
      const originWeek = history[origin];

      const naivePrediction = values[origin];
      const movingPredictions = movingAverageForecastHorizon(
        originValues,
        horizon,
        window
      );
      const predictedUnits = movingPredictions[movingPredictions.length - 1];
      const errorUnits = predictedUnits - actual;
      const absError = Math.abs(errorUnits);

      naiveErrors.push(naivePrediction - actual);
      movingAverageErrors.push(errorUnits);

      horizonComparisons.push({
        week_date: targetWeek.InvoiceDate,
        origin_date: originWeek.InvoiceDate,
        horizon_weeks: horizon,
        actual_units: actual,
        predicted_units: predictedUnits,
        naive_units: naivePrediction,
        error_units: errorUnits,
        abs_error: absError,
        pct_error: actual > 0 ? (absError / actual) * 100 : null,
      });
    }

    const [naiveMae, naiveRmse] = summarizeErrors(naiveErrors);
    const [movingMae, movingRmse] = summarizeErrors(movingAverageErrors);

    metrics.push({
      horizon_weeks: horizon,
      evaluation_origins: naiveErrors.length,
      naive_mae: naiveMae,
      naive_rmse: naiveRmse,
      moving_average_mae: movingMae,
      moving_average_rmse: movingRmse,
    });
    comparisonsByHorizon[horizon] = horizonComparisons;
  }

  return {
    stock_code: stockCode,
    evaluation_method: "rolling_origin_last_20_percent",
    metrics,
    comparisons: comparisonsByHorizon[1] ?? [],
    comparisons_by_horizon: comparisonsByHorizon,
  };
}
