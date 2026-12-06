const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

function buildUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  const normalizedBase = API_BASE_URL.endsWith("/")
    ? API_BASE_URL.slice(0, -1)
    : API_BASE_URL;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${normalizedBase}${normalizedPath}`;
}

export async function fetchApiJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(buildUrl(path), options);

  let payload: unknown = null;
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    const text = await response.text();
    payload = text || null;
  }

  if (!response.ok) {
    let message = response.statusText || "Request failed.";

    if (typeof payload === "object" && payload !== null) {
      const record = payload as Record<string, unknown>;
      if (typeof record.detail === "string") {
        message = record.detail;
      } else if (typeof record.error === "string") {
        message = record.error;
      } else if (typeof record.message === "string") {
        message = record.message;
      }
    } else if (typeof payload === "string" && payload.trim()) {
      message = payload;
    }

    throw new Error(message);
  }

  return payload as T;
}

export async function fetchAuthenticatedJson<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return fetchApiJson<T>(path, {
    ...options,
    headers,
  });
}
