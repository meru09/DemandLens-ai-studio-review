import { extname, basename } from "node:path";
import { NextResponse } from "next/server";
import { jsonError, requireBusinessAccess } from "@/lib/server/auth-middleware";
import { getStore, saveStore } from "@/lib/server/store";

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".csv", ".xlsx"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ businessId: string }> }
) {
  const { businessId } = await context.params;
  const access = requireBusinessAccess(request, businessId);
  if ("error" in access) {
    return access.error;
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("Expected multipart form data.", 400);
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return jsonError("File is required.", 400);
  }

  const originalFilename = basename(file.name || "");
  if (!originalFilename) {
    return jsonError("Filename is required.", 400);
  }

  const fileExtension = extname(originalFilename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(fileExtension)) {
    return jsonError("Only CSV and XLSX files are supported.", 400);
  }

  if (file.size === 0) {
    return jsonError("Uploaded file is empty.", 400);
  }

  if (file.size > MAX_FILE_SIZE) {
    return jsonError("File exceeds the 50 MB limit.", 413);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.byteLength === 0) {
    return jsonError("Uploaded file is empty.", 400);
  }

  const store = getStore();
  const dataset = {
    id: store.nextDatasetId++,
    business_id: access.business.id,
    original_filename: originalFilename,
    extension: fileExtension as ".csv" | ".xlsx",
    buffer,
    status: "uploaded",
    row_count: null,
    date_column: null,
    product_column: null,
    quantity_column: null,
    uploaded_at: new Date().toISOString(),
  };

  store.datasets.push(dataset);
  saveStore(store);

  return NextResponse.json(
    {
      dataset_id: dataset.id,
      business_id: dataset.business_id,
      original_filename: dataset.original_filename,
      status: dataset.status,
      uploaded_at: dataset.uploaded_at,
    },
    { status: 201 }
  );
}
