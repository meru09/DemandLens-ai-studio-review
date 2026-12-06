import { NextResponse } from "next/server";
import { createAccessToken, verifyPassword } from "@/lib/server/security";
import { getStore } from "@/lib/server/store";
import { jsonError } from "@/lib/server/auth-middleware";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };

  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  const store = getStore();
  const user = store.users.find((u) => u.email === email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json(
      { detail: "Invalid email or password." },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } }
    );
  }

  const accessToken = createAccessToken(user.id);

  return NextResponse.json({
    access_token: accessToken,
    token_type: "bearer",
    user: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
    },
  });
}
