import { NextRequest, NextResponse } from "next/server";
import { handleAuthError, requireSession } from "@/lib/auth/guards";
import { saveUploadedImage, StorageValidationError } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await requireSession(["ADMIN", "BARBER"]);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Файл не передан (ожидается поле file)" },
        { status: 400 }
      );
    }

    const result = await saveUploadedImage(file);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;

    if (err instanceof StorageValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }

    console.error("POST /api/uploads error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить изображение" },
      { status: 500 }
    );
  }
}
