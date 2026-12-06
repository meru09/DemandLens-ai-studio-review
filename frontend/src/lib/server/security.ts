import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const ACCESS_TOKEN_EXPIRE_SECONDS = 30 * 60;
const FALLBACK_DEV_SECRET = "demandlens-dev-secret-key-not-for-production";

let warnedMissingSecret = false;

export function getSecretKey(): string {
  const envSecret = process.env.SECRET_KEY?.trim();

  if (envSecret && envSecret !== "replace_with_a_secure_random_secret") {
    return envSecret;
  }

  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[DemandLens] SECRET_KEY is not set in environment; using ephemeral development fallback."
    );
  }

  return FALLBACK_DEV_SECRET;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const [, salt, expectedHex] = parts;
  const expectedBuffer = Buffer.from(expectedHex, "hex");
  const actualBuffer = scryptSync(plainPassword, salt, 64);

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, actualBuffer);
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf-8") : input;
  return buf.toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf-8");
}

export function createAccessToken(
  userId: number,
  expiresInSeconds: number = ACCESS_TOKEN_EXPIRE_SECONDS
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: String(userId),
      exp: nowSeconds + expiresInSeconds,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signature = createHmac("sha256", getSecretKey())
    .update(signingInput)
    .digest("base64url");

  return `${signingInput}.${signature}`;
}

export function decodeAccessToken(token: string): { sub: string; exp: number } {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid token format.");
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const signingInput = `${headerPart}.${payloadPart}`;
  const expectedSig = createHmac("sha256", getSecretKey())
    .update(signingInput)
    .digest();
  const actualSig = Buffer.from(signaturePart, "base64url");

  if (
    expectedSig.length !== actualSig.length ||
    !timingSafeEqual(expectedSig, actualSig)
  ) {
    throw new Error("Invalid token signature.");
  }

  const payload = JSON.parse(base64UrlDecode(payloadPart)) as {
    sub?: unknown;
    exp?: unknown;
  };

  if (typeof payload.sub !== "string" || typeof payload.exp !== "number") {
    throw new Error("Invalid token payload.");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSeconds) {
    throw new Error("Token expired.");
  }

  return { sub: payload.sub, exp: payload.exp };
}
