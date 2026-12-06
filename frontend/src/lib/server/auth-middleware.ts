import { NextResponse } from "next/server";
import { decodeAccessToken } from "./security";
import {
  getStore,
  type BusinessRecord,
  type UserRecord,
  type WeeklySaleRecord,
} from "./store";

export function jsonError(detail: string, status: number): NextResponse {
  return NextResponse.json({ detail }, { status });
}

export function requireAuthUser(
  request: Request
): { user: UserRecord } | { error: NextResponse } {
  const authHeader = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);

  if (!match) {
    return {
      error: NextResponse.json(
        { detail: "Not authenticated." },
        { status: 401, headers: { "WWW-Authenticate": "Bearer" } }
      ),
    };
  }

  const token = match[1].trim();
  let userId: number;

  try {
    const payload = decodeAccessToken(token);
    userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error("Invalid user ID.");
    }
  } catch {
    return {
      error: NextResponse.json(
        { detail: "Invalid or expired authentication token." },
        { status: 401, headers: { "WWW-Authenticate": "Bearer" } }
      ),
    };
  }

  const store = getStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    return {
      error: NextResponse.json(
        { detail: "User no longer exists." },
        { status: 401, headers: { "WWW-Authenticate": "Bearer" } }
      ),
    };
  }

  return { user };
}

export function requireBusinessAccess(
  request: Request,
  businessIdParam: string
): { user: UserRecord; business: BusinessRecord } | { error: NextResponse } {
  const auth = requireAuthUser(request);
  if ("error" in auth) {
    return auth;
  }

  const businessId = Number(businessIdParam);
  if (!Number.isInteger(businessId) || businessId <= 0) {
    return { error: jsonError("Business not found.", 404) };
  }

  const store = getStore();
  const membership = store.memberships.find(
    (m) => m.business_id === businessId && m.user_id === auth.user.id
  );

  if (!membership) {
    return { error: jsonError("Business not found.", 404) };
  }

  const business = store.businesses.find((b) => b.id === businessId);
  if (!business) {
    return { error: jsonError("Business not found.", 404) };
  }

  return { user: auth.user, business };
}

export function loadBusinessProcessedSales(
  businessId: number,
  datasetIdParam: string
): { sales: WeeklySaleRecord[]; datasetId: number } | { error: NextResponse } {
  const datasetId = Number(datasetIdParam);
  if (!Number.isInteger(datasetId) || datasetId <= 0) {
    return { error: jsonError("Dataset not found.", 404) };
  }

  const store = getStore();
  const dataset = store.datasets.find(
    (d) => d.id === datasetId && d.business_id === businessId
  );

  if (!dataset) {
    return { error: jsonError("Dataset not found.", 404) };
  }

  if (dataset.status !== "processed") {
    return { error: jsonError("Dataset has not been processed.", 409) };
  }

  const processing = store.processings.find(
    (p) => p.dataset_id === datasetId && p.business_id === businessId
  );

  if (!processing) {
    return { error: jsonError("Processed dataset is not available.", 409) };
  }

  return { sales: processing.weekly_sales, datasetId };
}
