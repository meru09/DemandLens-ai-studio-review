import { NextResponse } from "next/server";
import { createAccessToken, hashPassword } from "@/lib/server/security";
import { getStore, saveStore } from "@/lib/server/store";
import { jsonError } from "@/lib/server/auth-middleware";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown; business_name?: unknown };

  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const businessName =
    typeof body.business_name === "string" ? body.business_name.trim() : "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("Please provide a valid email address.", 422);
  }

  if (password.length < 8 || password.length > 128) {
    return jsonError("Password must be between 8 and 128 characters.", 422);
  }

  if (businessName.length < 2 || businessName.length > 150) {
    return jsonError(
      "Business name must be between 2 and 150 characters.",
      422
    );
  }

  const store = getStore();
  if (store.users.some((u) => u.email === email)) {
    return jsonError("An account with this email already exists.", 409);
  }

  const now = new Date().toISOString();
  const user = {
    id: store.nextUserId++,
    email,
    password_hash: hashPassword(password),
    created_at: now,
  };

  const business = {
    id: store.nextBusinessId++,
    business_name: businessName,
    created_at: now,
  };

  const membership = {
    user_id: user.id,
    business_id: business.id,
    role: "owner" as const,
  };

  store.users.push(user);
  store.businesses.push(business);
  store.memberships.push(membership);
  saveStore(store);

  const accessToken = createAccessToken(user.id);

  return NextResponse.json(
    {
      access_token: accessToken,
      token_type: "bearer",
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
      business: {
        id: business.id,
        business_name: business.business_name,
      },
    },
    { status: 201 }
  );
}
