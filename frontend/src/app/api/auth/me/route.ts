import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/server/auth-middleware";

export async function GET(request: Request) {
  const auth = requireAuthUser(request);
  if ("error" in auth) {
    return auth.error;
  }

  return NextResponse.json({
    id: auth.user.id,
    email: auth.user.email,
    created_at: auth.user.created_at,
  });
}
