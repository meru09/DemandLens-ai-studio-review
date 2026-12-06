import { NextResponse } from "next/server";
import { requireBusinessAccess } from "@/lib/server/auth-middleware";

export async function GET(
  request: Request,
  context: { params: Promise<{ businessId: string }> }
) {
  const { businessId } = await context.params;
  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  return NextResponse.json({
    business_id: access.business.id,
    business_name: access.business.business_name,
  });
}
