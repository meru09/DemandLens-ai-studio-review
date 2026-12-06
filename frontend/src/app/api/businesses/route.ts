import { NextResponse } from "next/server";
import { jsonError, requireAuthUser } from "@/lib/server/auth-middleware";
import { getStore, saveStore } from "@/lib/server/store";

export async function GET(request: Request) {
  const auth = requireAuthUser(request);
  if ("error" in auth) {
    return auth.error;
  }

  const store = getStore();
  const memberships = store.memberships.filter(
    (m) => m.user_id === auth.user.id
  );

  const result = memberships
    .map((m) => {
      const business = store.businesses.find((b) => b.id === m.business_id);
      if (!business) return null;
      return {
        business_id: business.id,
        business_name: business.business_name,
        role: m.role,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  const auth = requireAuthUser(request);
  if ("error" in auth) {
    return auth.error;
  }

  let body: { business_name?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const businessName =
    typeof body.business_name === "string" ? body.business_name.trim() : "";
  if (businessName.length < 2 || businessName.length > 100) {
    return jsonError(
      "Business name must be between 2 and 100 characters.",
      422
    );
  }

  const store = getStore();
  const userBusinesses = store.memberships
    .filter((m) => m.user_id === auth.user.id)
    .map((m) => store.businesses.find((b) => b.id === m.business_id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  if (
    userBusinesses.some(
      (b) => b.business_name.toLowerCase() === businessName.toLowerCase()
    )
  ) {
    return jsonError(
      `You already have a business workspace named "${businessName}".`,
      409
    );
  }

  const business = {
    id: store.nextBusinessId++,
    business_name: businessName,
    created_at: new Date().toISOString(),
  };

  store.businesses.push(business);
  store.memberships.push({
    business_id: business.id,
    user_id: auth.user.id,
    role: "owner",
  });
  saveStore(store);

  return NextResponse.json(
    {
      business_id: business.id,
      business_name: business.business_name,
      role: "owner" as const,
    },
    { status: 201 }
  );
}
